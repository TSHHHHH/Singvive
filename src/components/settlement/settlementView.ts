import * as T from 'three';
import { buildSettlement } from './settlementModel';
import type { Station } from './geometry';
import type { FactionId, PoiCategory, TimeOfDay, WeatherKind } from '../../game/types';

export function mountSettlement(
  host: HTMLElement,
  band: TimeOfDay,
  weather: WeatherKind,
  category: PoiCategory,
  faction: NonNullable<FactionId>,
  siteId: string,
  select: (id: Station) => void,
  failed: () => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  host.prepend(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const dark = band !== 'day' || category === 'mrt';
  const model = buildSettlement(scene, dark, category, faction, siteId);
  scene.add(new T.HemisphereLight(0xe4e7eb, 0x90897d, dark ? 0.74 : 1.27));
  const sun = new T.DirectionalLight(
    band === 'night' ? 0x97beff : band === 'dusk' ? 0xffae6a : 0xf4eddd,
    dark ? 1.25 : 2.1,
  );
  sun.position.set(-12, 11, 6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  // Rain falls beyond the covered deck, leaving its floor and fittings dry.
  const wet = category !== 'mrt' && (weather === 'rain' || weather === 'thunderstorm');
  const rain = wet
    ? new T.InstancedMesh(
        new T.BoxGeometry(0.018, 0.28, 0.018),
        new T.MeshBasicMaterial({
          color: 0xbad6e4,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
        weather === 'rain' ? 120 : 220,
      )
    : null;
  const drop = new T.Matrix4();
  if (rain) {
    rain.frustumCulled = false;
    sun.intensity *= 0.58;
    scene.add(rain);
  }
  function animate(t: number) {
    model.animate(t);
    if (!rain) return;
    for (let i = 0; i < rain.count; i++) {
      const side = i % 2 ? 1 : -1;
      const along = ((i * 3.731) % 18) - 9;
      const edge = (i * 1.871) % 2;
      const y = 5 - ((t * 8 + i * 2.27) % 6);
      drop.makeTranslation(
        i % 4 < 2 ? along : side * (8.4 + edge),
        y,
        i % 4 < 2 ? side * (6.4 + edge) : along * 0.72,
      );
      rain.setMatrixAt(i, drop);
    }
    rain.instanceMatrix.needsUpdate = true;
  }
  const pins = Array.from(host.querySelectorAll<HTMLElement>('[data-pin]'), (node) => ({
    node,
    point: model.anchors.get(node.dataset.pin as Station)!,
  }));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const initial = 0.51;
  let angle = initial,
    zoom = 1,
    width = 1,
    height = 1;
  let selected: Station | null = null,
    hovered: Station | null = null;
  const projected = new T.Vector3();
  const focus = new T.Vector3(0, 1, 0);
  const target = focus.clone();

  function draw() {
    const span = Math.max(23 / width, 18 / height) / (zoom * (1 + 0.065 * Math.hypot(focus.x, focus.z)));
    camera.left = (-width * span) / 2;
    camera.right = -camera.left;
    camera.top = (height * span) / 2;
    camera.bottom = -camera.top;
    camera.position.set(27 * Math.sin(angle), 21, 27 * Math.cos(angle)).add(focus);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    for (const mesh of model.pickable) {
      mesh.material.emissive.setHex(mesh.userData.station === (hovered ?? selected) ? 0x242321 : 0);
    }
    renderer.render(scene, camera);
    for (const { node, point } of pins) {
      projected.copy(point).project(camera);
      node.style.left = (1 + projected.x) * 50 + '%';
      node.style.top = (1 - projected.y) * 50 + '%';
    }
  }
  const resize = new ResizeObserver(() => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height);
    draw();
  });
  resize.observe(host);
  const ray = new T.Raycaster();
  function pick(e: PointerEvent): Station | null {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - rect.left)) / width - 1,
        1 - (2 * (e.clientY - rect.top)) / height,
      ),
      camera,
    );
    return ray.intersectObjects(model.pickable, false)[0]?.object.userData.station ?? null;
  }
  let drag: { id: number; x: number; y: number; start: number; moved: boolean } | null = null;
  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: angle, moved: false };
  };
  canvas.onpointermove = (e) => {
    if (!drag) {
      hovered = pick(e);
      canvas.style.cursor = hovered ? 'pointer' : 'grab';
    } else if (drag.id === e.pointerId) {
      const dx = e.clientX - drag.x;
      if (Math.hypot(dx, e.clientY - drag.y) > 5) drag.moved = true;
      if (drag.moved) angle = drag.start - dx * 0.009;
      hovered = null;
    }
    draw();
  };
  canvas.onpointerleave = () => {
    hovered = null;
    draw();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    const id = !drag.moved && pick(e);
    drag = null;
    if (id) select(id);
  };
  function adjust(turn: number, scale: number) {
    if (!scale) {
      angle = initial;
      zoom = 1;
      target.set(0, 1, 0);
      focus.copy(target);
    } else {
      angle += turn;
      zoom = T.MathUtils.clamp(zoom * scale, 0.75, 1.65);
    }
    draw();
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    adjust(0, Math.exp(-e.deltaY * 0.001));
  };
  canvas.addEventListener('webglcontextlost', failed);
  let frame = 0,
    last = 0;
  function tick(now: number) {
    if (now - last > 33 && host.clientWidth) {
      last = now;
      animate(now / 1000);
      if (focus.distanceToSquared(target) > 0.0001) {
        focus.lerp(target, 0.24);
        draw();
      } else renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(tick);
  }
  function playback() {
    cancelAnimationFrame(frame);
    if (motion.matches) focus.copy(target);
    animate(1);
    draw();
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(tick);
  }
  motion.addEventListener('change', playback);
  document.addEventListener('visibilitychange', playback);
  playback();
  return {
    adjust,
    highlight(id: Station | null) {
      selected = id;
      target.set(0, 1, 0);
      if (id) target.lerp(model.anchors.get(id)!, 0.42);
      if (motion.matches) focus.copy(target);
      draw();
    },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener('visibilitychange', playback);
      motion.removeEventListener('change', playback);
      canvas.removeEventListener('webglcontextlost', failed);
      canvas.remove();
      sun.shadow.dispose();
      const resources = new Set<T.BufferGeometry | T.Material>();
      scene.traverse((obj) => {
        if (obj instanceof T.InstancedMesh) obj.dispose();
        if (obj instanceof T.Mesh) {
          resources.add(obj.geometry);
          resources.add(obj.material);
        }
      });
      resources.forEach((r) => r.dispose());
      renderer.dispose();
    },
  };
}
