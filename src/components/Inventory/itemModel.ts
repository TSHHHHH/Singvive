import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { ModelId } from './itemModelIds';
import { weatherModel } from './itemWear';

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

  const red = mat(0xb63824), amber = mat(0xf6a634), dark = mat(0x41494c, 0.3);
  const brightSteel = mat(0xd9e2df, 0.18);
  function profile(points: [number, number][], depth: number, material: T.MeshStandardMaterial) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const geometry = new T.ExtrudeGeometry(shape, {
      depth, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1,
    });
    return mesh(geometry, material, 0, 0, -depth / 2);
  }
  function gripTape(y: number, width: number, depth: number) {
    const tape = mat(0xb3ac8c);
    for (const [i, angle] of [-0.12, 0.19, 0.09].entries()) {
      box(width + i * 0.009, 0.17, depth + i * 0.009, tape, 0, y + i * 0.13, 0, 0.05)
        .rotation.z = angle;
    }
  }
  function hammer() {
    box(0.27, 2.65, 0.3, amber, 0, -0.14, 0, 0.08);
    box(0.4, 1.4, 0.42, rubber, 0, -0.94, 0, 0.1);
    for (let i = 0; i < 5; i++)
      box(0.42, 0.06, 0.44, dark, 0, -0.52 - i * 0.22, 0);
    box(0.5, 0.56, 0.5, dark, 0, 1.13, 0, 0.08);
    gripTape(0.44, 0.31, 0.34);
    for (const side of [-1, 1]) {
      profile([[0.16, 1.39], [0.53, 1.32], [0.84, 1.1], [1, 0.8],
        [0.67, 1], [0.38, 1.06], [0.16, 1]], 0.13, steel).position.z += side * 0.13;
    }
    const neck = cyl(0.18, 0.38, steel, 1.13);
    neck.rotation.z = Math.PI / 2;
    neck.position.x = -0.39;
    const face = cyl(0.28, 0.28, brightSteel, 1.13);
    face.rotation.z = Math.PI / 2;
    face.position.x = -0.69;
    group.rotation.set(0.36, 0.47, -0.46);
  }
  function cleaver() {
    box(2, 1.22, 0.13, steel, 0.82, 0, 0, 0.06);
    box(1.98, 0.16, 0.08, brightSteel, 0.82, -0.65, 0);
    box(1.68, 0.44, 0.35, mat(0x723d26), -0.99, 0.35, 0, 0.1);
    box(0.16, 0.48, 0.38, dark, -0.26, 0.35, 0);
    for (const x of [-1.58, -1.03, -0.52]) {
      const rivet = cyl(0.065, 0.36, amber, 0.35);
      rivet.rotation.x = Math.PI / 2;
      rivet.position.x = x;
    }
    group.rotation.set(0.35, -0.42, 0.63);
  }
  function axe() {
    box(0.27, 3.3, 0.34, mat(0xc37b3b), 0, 0, 0, 0.08);
    box(0.34, 1.02, 0.39, rubber, 0, -1.17, 0, 0.08);
    box(0.35, 0.11, 0.4, red, 0, -0.81, 0);
    gripTape(-1.45, 0.38, 0.42);
    profile([[-0.89, 1.58], [0.33, 1.52], [0.94, 1.09], [0.4, 1.18],
      [0.18, 1], [-0.36, 0.98], [-0.78, 0.66], [-0.9, 1.06]], 0.43, red);
    profile([[-0.89, 1.58], [-1.06, 1.6], [-1.08, 1.05], [-0.91, 0.56],
      [-0.78, 0.66], [-0.9, 1.06]], 0.4, brightSteel);
    group.rotation.set(0.24, 0.38, -0.55);
  }
  function torch() {
    cyl(0.38, 2.16, rubber, -0.46);
    for (let i = 0; i < 6; i++) cyl(0.41, 0.08, dark, -1.12 + i * 0.19);
    cyl(0.43, 0.2, amber, -1.48);
    box(0.29, 0.4, 0.13, amber, 0, 0.25, 0.39, 0.06);
    mesh(new T.CylinderGeometry(0.71, 0.38, 0.53, 16), dark, 0, 0.84);
    cyl(0.71, 0.44, rubber, 1.32);
    cyl(0.72, 0.09, amber, 1.24);
    cyl(0.61, 0.05, steel, 1.55);
    cyl(0.5, 0.05, white, 1.58);
    cyl(0.18, 0.06, amber, 1.61);
    group.rotation.set(0.58, -0.25, -0.62);
  }
  function batteries() {
    for (const x of [-0.54, 0.54]) {
      cyl(0.49, 2.48, dark, 0).position.x = x;
      cyl(0.5, 0.72, amber, 0.87).position.x = x;
      cyl(0.5, 0.09, white, 0.41).position.x = x;
      for (const side of [-1, 1]) cyl(0.46, 0.07, steel, side * 1.25).position.x = x;
      cyl(0.19, 0.15, brightSteel, 1.35).position.x = x;
      box(0.35, 0.08, 0.05, rubber, x, 0.87, 0.5);
      box(0.08, 0.35, 0.05, rubber, x, 0.87, 0.5);
      box(0.35, 0.08, 0.05, white, x, -0.91, 0.49);
    }
    group.rotation.set(0.39, -0.3, -0.19);
  }
  function tape() {
    function ring(inner: number, outer: number, depth: number, material: T.MeshStandardMaterial) {
      const shape = new T.Shape();
      shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
      const hole = new T.Path();
      hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      mesh(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), material, 0, 0, -depth / 2);
    }
    ring(0.76, 0.86, 1.18, mat(0xbe9769));
    ring(0.86, 1.32, 1.14, steel);
    ring(1.32, 1.36, 1.15, dark);
    box(1.06, 0.055, 1.15, dark, 1.14, -0.8, 0).rotation.z = 0.61;
    group.rotation.set(0.56, -0.52, 0.18);
  }
  function fuel() {
    box(2.35, 2.48, 1.16, red, 0, -0.3, 0, 0.21);
    box(1.48, 0.22, 0.52, red, 0.3, 1.41, 0, 0.1);
    for (const side of [-1, 1]) {
      box(0.23, 0.65, 0.52, red, 0.3 + side * 0.62, 1.14, 0, 0.09);
      for (const angle of [-0.83, 0.83])
        box(2.44, 0.15, 0.13, red, 0, -0.32, side * 0.58, 0.06).rotation.z = angle;
      box(0.61, 0.61, 0.18, red, 0, -0.32, side * 0.59, 0.08);
    }
    cyl(0.26, 0.26, dark, 1).position.x = -0.86;
    cyl(0.32, 0.21, amber, 1.18).position.x = -0.86;
    for (const [i, angle] of [-0.15, -0.07, -0.19, -0.11].entries())
      box(0.032, 0.38, 0.01, white, -0.23 + i * 0.15, 0.46, 0.582).rotation.z = angle;
    box(0.035, 0.76, 0.01, white, 0, 0.46, 0.585).rotation.z = -1.15;
    group.rotation.set(0.29, -0.47, -0.07);
  }
  function toolbox() {
    box(3.34, 1.29, 1.66, dark, 0, -0.58, 0, 0.14);
    box(3.41, 0.14, 1.73, rubber, 0, 0.09, 0);
    box(3.38, 0.67, 1.7, amber, 0, 0.48, 0, 0.16);
    box(1.54, 0.19, 0.34, rubber, 0, 1.23, 0, 0.08);
    for (const side of [-1, 1]) {
      box(0.2, 0.5, 0.34, rubber, side * 0.67, 1, 0);
      box(0.39, 0.72, 0.14, rubber, side * 1.03, 0.06, 0.87);
      box(0.29, 0.45, 0.12, steel, side * 1.03, 0.12, 0.95);
      box(0.58, 0.26, 0.18, rubber, side * 1.03, 0.09, -0.84);
    }
    group.rotation.set(0.34, -0.46, -0.07);
  }

  function durian() {
    const husk = mat(0x788126);
    husk.flatShading = true;
    mesh(new T.IcosahedronGeometry(1.14, 2), husk, 0, -0.15).scale.y = 1.12;
    // Distribute the spikes over the shell in one draw call.
    const spikes = new T.InstancedMesh(new T.ConeGeometry(0.22, 0.41, 5), husk, 168);
    const spike = new T.Object3D();
    const up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < spikes.count; i++) {
      const y = 1 - (2 * i + 1) / spikes.count;
      const r = Math.sqrt(1 - y * y);
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      const normal = new T.Vector3(r * Math.cos(angle), y, r * Math.sin(angle));
      spike.quaternion.setFromUnitVectors(up, normal);
      spike.position.copy(normal).multiplyScalar(1.2);
      spike.position.y = spike.position.y * 1.12 - 0.15;
      spike.updateMatrix();
      spikes.setMatrixAt(i, spike.matrix);
      spikes.setColorAt(i, new T.Color([0xfff8b0, 0xd8ea92, 0xffffed][i % 3]));
    }
    group.add(spikes);
    cyl(0.15, 0.68, mat(0x80502a), 1.37).rotation.z = -0.27;
    group.rotation.set(0.21, -0.4, -0.33);
  }
  function toast() {
    const crust = mat(0xa35822), bread = mat(0xe69f49), kaya = mat(0x859435);
    const butter = mat(0xffdf79);
    for (const side of [-1, 1]) {
      const x = side * 0.72;
      for (const y of [-0.26, 0.26]) {
        box(1.35, 0.32, 2.58, crust, x, y, 0, 0.14);
        box(1.24, 0.32, 2.35, bread, x - side * 0.05, y * 1.1, 0, 0.12);
      }
      box(1.29, 0.13, 2.48, kaya, x, -0.065, 0, 0.06);
      box(1.19, 0.15, 2.43, butter, x, 0.05, 0.06, 0.05);
      for (let i = -2; i <= 2; i++)
        box(1.15, 0.018, 0.065, crust, x, 0.447, i * 0.38).rotation.y = -0.26;
    }
    group.rotation.set(0.69, -0.48, 0);
  }
  function nasiLemak() {
    const leaf = mat(0x38683a), vein = mat(0x548641);
    box(2.96, 0.09, 2.65, leaf, 0, -0.38, 0);
    for (let i = -5; i <= 5; i++)
      box(2.89, 0.025, 0.03, vein, 0, -0.33, i * 0.21);
    mesh(new T.SphereGeometry(0.94, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), white,
      -0.42, -0.33, 0.21).scale.y = 0.88;
    const grains = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), mat(0xfff6dc), 64);
    const grain = new T.Object3D();
    grain.scale.set(0.068, 0.036, 0.033);
    for (let i = 0; i < grains.count; i++) {
      const y = (i + 0.5) / grains.count;
      const r = Math.sqrt(1 - y * y) * 0.93;
      const a = i * 2.4;
      grain.position.set(-0.42 + r * Math.cos(a), -0.33 + y * 0.82, 0.21 + r * Math.sin(a));
      grain.rotation.y = i;
      grain.updateMatrix();
      grains.setMatrixAt(i, grain.matrix);
    }
    group.add(grains);
    const skin = mat(0x24512e), cucumber = mat(0xb7d574);
    for (let i = 0; i < 3; i++) {
      const x = -1 + i * 0.47;
      cyl(0.36, 0.12, skin, -0.26 + i * 0.12).position.setX(x).setZ(-0.86);
      cyl(0.29, 0.02, cucumber, -0.19 + i * 0.12).position.setX(x).setZ(-0.86);
    }
    mesh(new T.SphereGeometry(0.55, 16, 10), white, 0.84, -0.19, -0.56).scale.y = 0.45;
    mesh(new T.SphereGeometry(0.29, 12, 8), amber, 0.84, 0.02, -0.56).scale.y = 0.55;
    mesh(new T.DodecahedronGeometry(0.46), mat(0x9a2912), 0.91, -0.12, 0.59).scale.y = 0.5;
    const ikanBilis = mat(0xca8337);
    for (let i = 0; i < 5; i++)
      box(0.38, 0.06, 0.07, ikanBilis, 0.79 + i * 0.055, 0.09, 0.36 + i * 0.1)
        .rotation.y = Math.sin(i * 4) * 0.7;
    group.rotation.set(0.94, 0, -0.2);
  }
  function kopi() {
    const blue = mat(0x16416a), coffee = mat(id === 'kopi_c' ? 0xb7733e : 0x351809);
    cyl(1.63, 0.13, white, -0.85);
    cyl(1.55, 0.04, blue, -0.77);
    cyl(1.48, 0.05, white, -0.74);
    mesh(new T.CylinderGeometry(1.02, 0.73, 1.52, 32), white, 0, 0.03);
    mesh(new T.CylinderGeometry(1.02, 1.01, 0.11, 32), blue, 0, 0.71);
    mesh(new T.TorusGeometry(0.97, 0.064, 8, 32), white, 0, 0.8).rotation.x = Math.PI / 2;
    mesh(new T.CylinderGeometry(0.94, 0.94, 0.03, 32), coffee, 0, 0.8);
    mesh(new T.TorusGeometry(0.44, 0.1, 8, 24), white, 1.14, 0.13).scale.y = 1.1;
    group.rotation.set(0.55, -0.32, 0);
  }
  function bandung() {
    const pink = mat(0xeb7199), ice = mat(0xffc7d5);
    mesh(new T.CylinderGeometry(0.93, 0.66, 2.35, 24), pink, 0, -0.39);
    for (let i = 0; i < 6; i++)
      box(0.38, 0.23, 0.37, ice, Math.sin(i) * 0.59, 0.81, Math.cos(i) * 0.59, 0.06)
        .rotation.set(0.18, i, -0.32);
    mesh(new T.TorusGeometry(0.91, 0.065, 8, 24), white, 0, 0.8).rotation.x = Math.PI / 2;
    const straw = mesh(new T.CylinderGeometry(0.083, 0.083, 1.26, 12, 1, true), red, 0.23, 1.16);
    straw.material.side = T.DoubleSide;
    straw.rotation.z = -0.29;
    group.rotation.set(0.44, 0.14, -0.14);
  }
  function milo() {
    const green = mat(0x137134);
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#178142';
      ctx.fillRect(0, 0, 1024, 512);
      ctx.translate(512, 238);
      ctx.rotate(-0.18);
      for (const [i, color] of ['#ebbb43', '#733219', '#fff1d2'].entries()) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 210 - i * 12, 135 - i * 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.transform(1, 0, -0.17, 1, 0, 0);
      ctx.strokeStyle = '#672813';
      ctx.lineWidth = 21;
      ctx.beginPath();
      ctx.moveTo(-137, 47);
      ctx.lineTo(-137, -47);
      ctx.lineTo(-104, 6);
      ctx.lineTo(-71, -47);
      ctx.lineTo(-71, 47);
      ctx.moveTo(-37, -47);
      ctx.lineTo(-37, 47);
      ctx.moveTo(-3, -47);
      ctx.lineTo(-3, 37);
      ctx.lineTo(46, 37);
      ctx.moveTo(137, 0);
      ctx.ellipse(99, 0, 38, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      green.color.set(0xffffff);
      green.map = new T.CanvasTexture(canvas);
      green.map.colorSpace = T.SRGBColorSpace;
    }
    mesh(new T.CylinderGeometry(1.04, 1.04, 2.65, 32), green).rotation.y = Math.PI;
    for (const side of [-1, 1]) {
      mesh(new T.CylinderGeometry(1.07, 1.07, 0.12, 32), steel, 0, side * 1.32);
      mesh(new T.CylinderGeometry(0.95, 0.95, 0.05, 32), dark, 0, side * 1.38);
      mesh(new T.CylinderGeometry(0.89, 0.89, 0.06, 32), steel, 0, side * 1.39);
    }
    group.rotation.set(0.33, 0.15, 0.12);
  }
  function ezLink() {
    box(3.46, 2.18, 0.09, mat(0x0067ae), 0, 0, 0);
    const aqua = mat(0x13c5bf);
    for (const side of [-1, 1]) {
      box(3.43, 0.32, 0.012, aqua, 0, -0.9, side * 0.046);
      box(0.47, 0.38, 0.018, amber, -1.18, 0.18, side * 0.05);
      box(0.46, 0.016, 0.008, dark, -1.18, 0.18, side * 0.06);
      for (const x of [-1.27, -1.09])
        box(0.016, 0.37, 0.008, dark, x, 0.18, side * 0.06);
      for (const angle of [0.13, Math.PI + 0.13])
        mesh(new T.RingGeometry(0.5, 0.68, 32, 1, angle, Math.PI - 0.26),
          white, 0.14, 0.08, side * 0.054).rotation.y = side < 0 ? Math.PI : 0;
      mesh(new T.CircleGeometry(0.24, 24), white, 0.14, 0.08, side * 0.054)
        .rotation.y = side < 0 ? Math.PI : 0;
    }
    group.rotation.set(0.25, -0.39, 0.22);
  }
  function angBao() {
    const gold = mat(0xffc14a, 0.23);
    box(1.96, 3.16, 0.11, mat(0xb51716), 0, 0, 0);
    profile([[-0.96, 1.56], [0.96, 1.56], [0.96, 1.14], [0, 0.74], [-0.96, 1.14]],
      0.025, red).position.z = -0.09;
    for (const side of [-1, 1]) {
      box(1.71, 0.035, 0.01, gold, 0, side * 1.43, 0.058);
      box(0.035, 2.88, 0.01, gold, side * 0.85, 0, 0.058);
    }
    mesh(new T.TorusGeometry(0.59, 0.035, 8, 36), gold, 0, 0, 0.065);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      mesh(new T.SphereGeometry(0.19, 12, 8), gold, 0.28 * Math.sin(a), 0.28 * Math.cos(a), 0.067)
        .scale.z = 0.18;
    }
    mesh(new T.CircleGeometry(0.14, 24), gold, 0, 0, -0.115).rotation.y = Math.PI;
    group.rotation.set(0.16, -0.36, -0.21);
  }
  const builders = {
    kitchen_knife: blade, medkit: kit, canned_sardines: tin,
    hammer, meat_cleaver: cleaver, fire_axe: axe, torch,
    batteries, duct_tape: tape, fuel_can: fuel, toolbox,
    durian, kaya_toast: toast, nasi_lemak: nasiLemak, kopi_c: kopi, kopi_o: kopi,
    bandung, milo_tin: milo, ez_link_card: ezLink, red_packet: angBao,
  } satisfies Record<ModelId, () => void>;
  builders[id]();
  return group;
}

export function mountModel(canvas: HTMLCanvasElement, id: ModelId) {
  const model = makeModel(id);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const wear = weatherModel(model, id);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(27, 1, 0.1, 60);
  const key = new T.DirectionalLight(0xffe0b3, 2.15);
  key.position.set(-3, 5, 4);
  const rim = new T.DirectionalLight(0xb7e5ff, 2.65);
  rim.position.set(3, 3, -4);
  scene.add(model, key, rim, new T.HemisphereLight(0xddeaf4, 0xad9479, 1.22));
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
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    wear?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { scale, reset, dispose };
}
