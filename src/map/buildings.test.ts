import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Map as MlMap } from 'maplibre-gl';
import { BUILDINGS_LAYER, BuildingEngine } from './buildings';
import { nearbyCamps } from './factionCamps';
import { REVEAL_MS } from './revealMotion';

it('only shows occupied camps with both the site and shelter inside live sight', () => {
  const site = { lat: 1.3, lng: 103.8, color: '#aaa', category: 'park' as const };
  const sites = [
    { ...site, id: 'camp', occupied: true },
    { ...site, id: 'empty', occupied: false },
    { ...site, id: 'edge', occupied: true },
    { ...site, id: 'far', lat: 1.31, occupied: true },
  ];
  const visible = nearbyCamps(sites, { ...site, r: 200 }, new Map([['edge', [103.81, 1.3]]]));
  expect(visible.map(c => c.id)).toEqual(['camp']);
});

/** Loaded-tile fixture; leave WebGL installation to browser integration. */
function loadedEngine() {
  vi.spyOn(BuildingEngine.prototype as unknown as { install(): void }, 'install').mockImplementation(() => {});
  const states = new Map<number, Record<string, unknown>>();
  const map = {
    getZoom: () => 16,
    getSource: vi.fn(),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    on: vi.fn(),
    getLayer: (id: string) => id === BUILDINGS_LAYER ? { id } : undefined,
    getFeatureState: ({ id }: { id: number }) => states.get(id) ?? {},
    removeFeatureState: ({ id }: { id: number }, key: string) => {
      const state = states.get(id);
      if (state) delete state[key];
    },
    setFeatureState: ({ id }: { id: number }, state: Record<string, unknown>) => {
      states.set(id, { ...states.get(id), ...state });
    },
  } as unknown as MlMap;
  const engine = new BuildingEngine(map);
  // Two loaded buildings, one under a discovered site's marker, ~556 m apart.
  Object.assign(engine, {
    index: new Map([
      [1, { lat: 1.3, lng: 103.8, h: 40, part: false }],
      [2, { lat: 1.305, lng: 103.8, h: 60, part: false }],
    ]),
    sites: new Map([['visited', { id: 'visited', lat: 1.305, lng: 103.8, category: 'clinic', color: '#ffffff' }]]),
    siteFeatures: new Map([['visited', [2]]]),
    roofs: new Map([['visited', 60]]),
  });
  engine.setInstant(true);
  return { engine, states };
}

afterEach(() => vi.restoreAllMocks());

it('restores enclosed wings and their shadows when a shell falls or leaves sight', () => {
  const { engine, states } = loadedEngine();
  Object.assign(engine, { shells: new Map([[1, 2]]) });
  engine.setReveal({ lat: 1.3, lng: 103.8, radius: 800 });
  expect(states.get(1)?.shellScale).toBe(0);
  expect(engine.buildingRise(1)).toBe(0);
  states.set(2, { ...states.get(2), aruin: 0.5 });
  engine.setSites([]);
  expect(states.get(1)?.shellScale).toBeUndefined();
  expect(engine.buildingRise(1)).toBe(1);
  states.set(2, { ...states.get(2), aruin: 1 });
  engine.setSites([]);
  expect(engine.buildingRise(1)).toBe(0);
  engine.setReveal({ lat: 1.3, lng: 103.8, radius: 200 });
  expect(engine.buildingRise(1)).toBe(1);
});

describe('buildings follow current travel range', () => {
  it('skips tiny rise changes but always writes the final roof and ground heights', () => {
    const { engine, states } = loadedEngine();
    const animation = engine as unknown as { stepRise(now: number): void };
    const revision = engine.shadowHeightRevision;
    Object.assign(engine, {
      rising: new Set([1, 2]),
      rise: new Map([
        [1, { from: 0, to: 1, start: 0, v: 0.998 }],
        [2, { from: 1, to: 0, start: 0, v: 0.002 }],
      ]),
    });
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
    try {
      animation.stepRise(REVEAL_MS * 0.9);
      expect(states.size).toBe(0);
      expect(engine.shadowHeightRevision).toBe(revision);
      animation.stepRise(REVEAL_MS);
      expect(states.get(1)?.rise).toBe(1);
      expect(states.get(2)?.rise).toBe(0);
      expect(engine.shadowHeightRevision).toBe(revision + 1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps structure, skips distant detail writes and restores the current rise when zooming in', () => {
    const { engine } = loadedEngine();
    let zoom = 16;
    let lat = 1.3;
    const updateData = vi.fn();
    const setFeatureState = vi.fn();
    const detail = { visible: false, pieces: [{ id: 12, properties: { kind: 'glass' } }] };
    Object.assign(engine, {
      map: {
        getCenter: () => ({ lat, lng: 103.8 }),
        getZoom: () => zoom,
        getSource: () => ({ updateData }),
        setFeatureState,
      },
      ruinSent: new Map([['b:1', { owner: 1, pieces: [{ id: 11 }], detail }]]),
      pieceBaked: new Map([['b:1', 1]]),
    });
    const render = engine as unknown as {
      syncRuinDetail(): void;
      setPieceRise(key: string, rise: number): void;
    };
    expect(engine.wreckRise('b:1')).toBe(1);
    render.syncRuinDetail();
    expect(updateData).toHaveBeenCalledWith({ add: detail.pieces, remove: [] });
    render.setPieceRise('b:1', 0.7);
    expect(setFeatureState).toHaveBeenCalledTimes(2);
    lat = 1.3016; // Inside the retention band at about 178 m.
    render.syncRuinDetail();
    expect(updateData).toHaveBeenCalledTimes(1);
    lat = 1.303;
    render.syncRuinDetail();
    expect(updateData).toHaveBeenLastCalledWith({ add: [], remove: [12] });
    render.setPieceRise('b:1', 0.2);
    render.setPieceRise('b:1', 0.2);
    expect(setFeatureState).toHaveBeenCalledTimes(3);
    expect(setFeatureState).toHaveBeenLastCalledWith(expect.objectContaining({ id: 11 }), { rise: 0.2 });
    expect(engine.wreckRise('b:1')).toBe(0.2);
    zoom = 17.25;
    render.syncRuinDetail();
    expect(updateData).toHaveBeenCalledTimes(2);
    zoom = 18;
    render.syncRuinDetail();
    expect(setFeatureState).toHaveBeenLastCalledWith(expect.objectContaining({ id: 12 }), { rise: 0.2 });
    expect(updateData).toHaveBeenLastCalledWith({ add: detail.pieces, remove: [] });
  });

  it('includes loaded shadow casters beyond the old count and distance limits and reuses tile fragments', () => {
    const { engine } = loadedEngine();
    const ids = Array.from({ length: 220 }, (_, i) => i);
    const index = new Map(ids.map(id => [id, { lat: 1.3, lng: 103.8 + id * 0.00002, h: 20 }]));
    const features = ids.map(id => ({
      id, properties: { height: 20 }, geometry: { type: 'Polygon', coordinates: [[[103.8, 1.3], [103.81, 1.3], [103.8, 1.31], [103.8, 1.3]]] },
    }));
    const querySourceFeatures = vi.fn(() => [...features, features[219]]);
    Object.assign(engine, { index, map: { querySourceFeatures } });
    const far = engine.shadowBlocks(1.3, 103.8, 600);
    expect(far).toHaveLength(220);
    expect(far[219].parts[0].polygons).toHaveLength(2);
    const near = engine.shadowBlocks(1.3, 103.8, 100);
    expect(near).toContain(far[0]);
    expect(near).not.toContain(far[219]);
    expect(querySourceFeatures).toHaveBeenCalledTimes(1);
  });

  it('lowers discovered buildings and badges as range shrinks, then raises them on recovery', () => {
    const { engine, states } = loadedEngine();
    let badgeHeight: number | undefined;
    engine.onRoofs = (roofs) => { badgeHeight = roofs.get('visited'); };
    engine.setReveal({ lat: 1.3, lng: 103.8, radius: 800 });
    expect(states.get(2)?.rise).toBe(1);
    expect(engine.roofHeights(true).get('visited')).toBe(60);

    engine.setReveal({ lat: 1.3, lng: 103.8, radius: 200 });
    expect(states.get(1)?.rise).toBe(1);
    expect(states.get(2)?.rise).toBe(0);
    expect(engine.roofHeights(true).get('visited')).toBe(0);
    expect(badgeHeight).toBe(0);
    // The block cutaway still needs its real height when the marker is on the ground.
    expect(engine.roofHeights().get('visited')).toBe(60);

    engine.setReveal({ lat: 1.3, lng: 103.8, radius: 800 });
    expect(states.get(2)?.rise).toBe(1);
    expect(engine.roofHeights(true).get('visited')).toBe(60);
    expect(badgeHeight).toBe(60);
  });

  it('lowers buildings left behind when the player moves, even though they were seen', () => {
    const { engine, states } = loadedEngine();
    engine.setReveal({ lat: 1.3, lng: 103.8, radius: 200 });
    expect(states.get(1)?.rise).toBe(1);

    engine.setReveal({ lat: 1.305, lng: 103.8, radius: 200 });
    expect(states.get(1)?.rise).toBe(0);
    expect(states.get(2)?.rise).toBe(1);
  });
});
