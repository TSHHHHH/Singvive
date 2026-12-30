// npm run profile [-- http://localhost:5190] — use a temporary Vite server by default.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const origin = process.argv[2] && new URL(process.argv[2]);
if (origin) assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'Use a local dev server');
const quality = process.env.SHADOW_QUALITY ?? 'on';
assert.ok(['on', 'high'].includes(quality), 'SHADOW_QUALITY must be on or high');
const channel = process.env.BROWSER_CHANNEL || 'msedge';
const [width, height] = (process.env.PROFILE_VIEWPORT ?? '1920x1080').split('x').map(Number);
assert.ok(Number.isInteger(width) && width >= 1024 && Number.isInteger(height) && height > 0,
  'PROFILE_VIEWPORT must be a desktop size like 1920x1080');
let server, browser;
try {
  if (!origin) {
    server = await createServer({ mode: 'itch', server: { host: '127.0.0.1', port: 5191, hmr: false } });
    await server.listen();
  }
  browser = await chromium.launch({ channel });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/Building shadows unavailable|GL_INVALID|Shader Error/.test(message.text())) errors.push(message.text());
    if (message.text().startsWith('[map]')) console.warn(message.text());
  });
  await page.goto(origin?.href ?? server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__game);
  const spawn = await page.evaluate(async quality => {
    const { useSettings } = await import('/src/game/settings.ts');
    useSettings.getState().setSetting('buildingShadows', quality);
    useSettings.getState().setSetting('showGuideOnStart', 'off');
    const game = window.__game.getState();
    game.commitCharacter({
      name: 'Render benchmark', attributes: { strength: 5, dexterity: 5, endurance: 5, perception: 5, wits: 5 }, traitIds: [],
    });
    // setSpawn mints its seed synchronously before the first await. Keep the
    // override local to that call, leaving MapLibre and animation randomness alone.
    const random = Math.random;
    try {
      Math.random = () => 0.314159265;
      return game.setSpawn({ lat: 1.3048, lng: 103.8318, name: 'Orchard' });
    } finally { Math.random = random; }
  }, quality);
  assert.equal(spawn, 'ok');
  await page.waitForFunction(() => window.__buildings?.shadowDisc && window.__map.getLayer('building-shadows'));
  await page.evaluate(() => {
    window.__game.setState({ hour: 13 });
    window.__map.jumpTo({ center: [103.8318, 1.3048], zoom: 16.25, pitch: 47, bearing: -30 });
  });
  await page.waitForFunction(() => window.__buildings.shadowBlocks(1.3048, 103.8318, 700).length > 160, null, {
    timeout: 60000, polling: 500,
  });
  console.log('Profiling Orchard movement…');
  const report = await page.evaluate(async () => {
    const map = window.__map;
    const engine = window.__buildings;
    const radius = engine.shadowDisc.r;
    const gl = map.getCanvas().getContext('webgl2');
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const samples = [];
    let riseWrites = 0;
    const setState = map.setFeatureState;
    map.setFeatureState = function (target, state) {
      if (target.source === 'ruins-3d-src' && 'rise' in state) riseWrites++;
      return setState.call(this, target, state);
    };
    const layer = map.getLayer('building-shadows').implementation;
    const original = layer.render;
    let counters;
    layer.onProfileDraw = (refresh, calls, triangles) => {
      Object.assign(counters, { refresh, calls, triangles });
    };
    layer.render = function (...args) {
      const start = performance.now();
      try { return original.apply(this, args); }
      finally { counters.shadowMs += performance.now() - start; }
    };
    const frame = () => new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Map stopped rendering')), 10000);
      map.once('render', () => {
        clearTimeout(timeout);
        resolve(performance.now());
      });
      map.triggerRepaint();
    });
    // Keep the camera, reveal work and projection identical. Visibility isolates
    // drawing only. The building engine still updates in every configuration.
    async function glide(mode, pass) {
      const visible = (id, show) => map.setLayoutProperty(id, 'visibility', show ? 'visible' : 'none');
      counters = { shadowMs: 0 };
      visible('building-shadows', mode === 'full');
      visible('ruins-3d', mode === 'full' || mode === 'models');
      visible('buildings-3d', mode !== 'base');
      let previous = await frame();
      for (let i = 0; i < 165; i++) {
        riseWrites = 0;
        counters = { shadowMs: 0, refresh: false, calls: 0, triangles: 0 };
        const lng = 103.8318 + i * 0.000008;
        const start = performance.now();
        engine.setReveal({ lat: 1.3048, lng, radius });
        const revealMs = performance.now() - start;
        map.jumpTo({ center: [lng, 1.3048] });
        const now = await frame();
        if (pass && i >= 15) {
          let pieces = 0;
          for (const model of engine.ruinSent.values()) {
            pieces += model.pieces.length + (model.detail?.visible ? model.detail.pieces.length : 0);
          }
          samples.push({ mode, pass, i, frameMs: now - previous, revealMs, modelsLoaded: engine.ruinSent.size,
            pieces, riseWrites, ...counters });
        }
        previous = now;
      }
    }
    await glide('full', 0);
    const modes = ['base', 'buildings', 'models', 'full'];
    for (const mode of modes) await glide(mode, 1);
    for (const mode of modes.reverse()) await glide(mode, 2);
    return {
      gpu: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      seed: window.__game.getState().seed,
      rangeMetres: Math.round(radius),
      castersAtEnd: engine.shadowBlocks(engine.shadowDisc.lat, engine.shadowDisc.lng, radius).length,
      samples,
    };
  });
  assert.deepEqual(errors, []);
  assert.ok(report.samples.some(s => s.mode === 'models' && s.modelsLoaded > 0), 'No ruin models loaded');
  assert.ok(report.samples.every(s => s.mode === 'full' ? s.calls > 0 : !s.calls),
    'Shadow drawing did not match the requested modes');
  const summary = {};
  for (const mode of ['base', 'buildings', 'models', 'full']) {
    const rows = report.samples.filter(s => s.mode === mode);
    const sorted = rows.map(s => s.frameMs).sort((a, b) => a - b);
    const round = n => Math.round(n * 100) / 100;
    const mean = key => rows.reduce((sum, s) => sum + s[key], 0) / rows.length;
    const pct = p => round(sorted[Math.ceil(sorted.length * p) - 1]);
    summary[mode] = {
      fps: round(1000 / mean('frameMs')), medianMs: pct(.5), p95Ms: pct(.95), p99Ms: pct(.99),
      overBudget60: rows.filter(s => s.frameMs > 1000 / 60).length,
      over33ms: rows.filter(s => s.frameMs > 1000 / 30).length,
      piecesAvg: Math.round(mean('pieces')), riseWritesAvg: Math.round(mean('riseWrites')),
      revealAvgMs: round(mean('revealMs')), shadowAvgMs: round(mean('shadowMs')),
      refreshes: rows.filter(s => s.refresh).length,
      shadowCallsAvg: round(mean('calls')), shadowTrianglesAvg: Math.round(mean('triangles')),
    };
  }
  const metadata = { channel, browser: browser.version(), width, height, quality, framesPerMode: 300 };
  const path = 'tmp/render-' + Date.now() + '.json';
  await mkdir('tmp', { recursive: true });
  await writeFile(path, JSON.stringify({ ...metadata, summary, ...report }, null, 2));
  console.log(report.gpu, report.drawingBuffer, metadata);
  console.table(summary);
  console.log('Frame samples saved to', path);
} finally {
  await browser?.close();
  await server?.close();
}
