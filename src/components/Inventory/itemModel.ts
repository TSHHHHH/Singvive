import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { ModelId } from './itemModelIds';

function makeModel(id: ModelId) {
  const group = new T.Group();
  const mat = (color: number, metalness = 0, roughness = 0.54) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const steel = mat(0x9cabb1, 0.24, 0.67),
    rubber = mat(0x292d29),
    white = mat(0xe7e0ca);
  function mesh(g: T.BufferGeometry, m: T.MeshStandardMaterial, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(g, m);
    group.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function box(
    w: number,
    h: number,
    d: number,
    m: T.MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    r = 0.035,
  ) {
    return mesh(new RoundedBoxGeometry(w, h, d, 1, r), m, x, y, z);
  }
  function cyl(r: number, h: number, m: T.MeshStandardMaterial, y: number) {
    return mesh(new T.CylinderGeometry(r, r, h, 12), m, 0, y, 0);
  }
  function blade() {
    const shape = new T.Shape(
      [
        [-0.35, 0.32],
        [1.66, 0.32],
        [2.56, -0.05],
        [1.58, -0.32],
        [-0.35, -0.32],
      ].map((p) => new T.Vector2(...p)),
    );
    mesh(new T.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }), steel, 0, 0, -0.06);
    const edge = new T.Shape(
      [
        [-0.22, -0.32],
        [1.58, -0.32],
        [2.56, -0.05],
        [1.53, -0.16],
        [-0.08, -0.16],
      ].map((p) => new T.Vector2(...p)),
    );
    const bright = mat(0xd5ded9);
    bright.side = T.DoubleSide;
    for (const side of [-1, 1]) mesh(new T.ShapeGeometry(edge), bright, 0, 0, 0.061 * side);
    box(2.04, 0.61, 0.41, mat(0x566047), -1.43, 0, 0, 0.1);
    box(0.21, 0.99, 0.51, rubber, -0.41, 0, 0, 0.045);
    box(0.27, 0.64, 0.44, rubber, -2.34, 0, 0, 0.07);
    box(0.15, 0.61, 0.42, mat(0xd99841), -0.64, 0, 0);
    group.rotation.set(0.24, -0.34, 0.78);
  }
  function kit() {
    const cloth = mat(0xa23b2b);
    box(3.05, 2.2, 1.05, cloth, 0, 0, 0, 0.25);
    box(3.07, 2.22, 0.115, mat(0x572722), 0, 0, 0, 0.05);
    box(1.2, 0.17, 0.26, rubber, 0, 1.39, 0);
    for (const s of [-1, 1]) {
      box(0.17, 0.41, 0.26, rubber, s * 0.515, 1.23, 0);
      box(1.15, 0.38, 0.06, white, 0, 0, s * 0.536);
      box(0.38, 1.15, 0.058, white, 0, 0, s * 0.536);
    }
    group.rotation.set(0.29, -0.52, -0.09);
  }
  function tin() {
    const body = mat(0xffffff);
    body.flatShading = true;
    steel.flatShading = true;
    cyl(1.08, 2.46, body, 0).rotation.y = Math.PI;
    for (const s of [-1, 1]) cyl(1.12, 0.15, steel, s * 1.23);
    const band = mat(0xb4532e);
    band.flatShading = true;
    cyl(1.085, 0.38, band, -0.86);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const a = canvas.getContext('2d');
    if (a) {
      a.scale(0.25, 0.25);
      a.fillStyle = '#245651';
      a.fillRect(0, 0, 2048, 512);
      a.translate(1024, 205);
      a.scale(300, 225);
      a.fillStyle = '#ede1bf';
      a.beginPath();
      for (const [x, y] of [
        [-0.61, 0.24],
        [-0.33, 0.08],
        [-0.06, 0.26],
        [0.34, 0.24],
        [0.64, 0],
        [0.34, -0.24],
        [-0.06, -0.26],
        [-0.33, -0.08],
        [-0.61, -0.24],
      ])
        a.lineTo(x, y);
      a.fill();
      a.fillStyle = '#245651';
      a.beginPath();
      a.arc(0.33, 0, 0.052, 0, 7);
      a.fill();
      body.map = new T.CanvasTexture(canvas);
      body.map.colorSpace = T.SRGBColorSpace;
    }
    group.rotation.set(0.37, 0.21, 0.14);
  }

  const builders = { kitchen_knife: blade, medkit: kit, canned_sardines: tin };
  builders[id]();
  return group;
}

export function mountModel(canvas: HTMLCanvasElement, id: ModelId) {
  const model = makeModel(id);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(27, 1, 0.1, 60);
  const key = new T.DirectionalLight(0xffecd1, 1.6);
  key.position.set(-3, 5, 4);
  const rim = new T.DirectionalLight(0xfff6eb, 2);
  rim.position.set(3, 3, -4);
  scene.add(model, key, rim, new T.HemisphereLight(0xf0faff, 0xc3b9a6, 1.9));
  const home = model.quaternion.clone();
  let zoom = 1;
  function render() {
    cam.position.z = (id === 'kitchen_knife' ? 10.8 : 8.7) / Math.min(1, cam.aspect) / zoom;
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  const observer = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    cam.aspect = w / h;
    renderer.setSize(w, h, false);
    render();
  });
  observer.observe(canvas);
  function scale(multiplier: number) {
    zoom = T.MathUtils.clamp(zoom * multiplier, 0.65, 2.6);
    render();
  }
  function reset() {
    model.quaternion.copy(home);
    zoom = 1;
    render();
  }
  const up = new T.Vector3(0, 1, 0),
    right = new T.Vector3(1, 0, 0);
  let last: PointerEvent | null = null;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    last = e;
  };
  canvas.onpointermove = (e) => {
    if (last?.pointerId !== e.pointerId) return;
    model.rotateOnWorldAxis(up, (e.clientX - last.clientX) * 0.012);
    model.rotateOnWorldAxis(right, (e.clientY - last.clientY) * 0.012);
    last = e;
    render();
  };
  canvas.onlostpointercapture = () => {
    last = null;
  };
  canvas.ondblclick = reset;
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(Math.exp(-e.deltaY * 0.001));
  };
  function dispose() {
    observer.disconnect();
    canvas.onpointerdown =
      canvas.onpointermove =
      canvas.onlostpointercapture =
      canvas.ondblclick =
      canvas.onwheel =
        null;
    model.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { scale, reset, dispose };
}
