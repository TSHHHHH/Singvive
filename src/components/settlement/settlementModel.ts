import * as T from 'three';
import type { FactionId, PoiCategory } from '../../game/types';
import { geometry } from './geometry';
import { building } from './building';
import { commonFolk, cordon, tong, circle, gate } from './furnishings';

const furnish = { gotong: commonFolk, muster: cordon, syndicate_88: tong, sta: circle };

export function buildSettlement(
  scene: T.Scene,
  dark: boolean,
  category: PoiCategory,
  faction: NonNullable<FactionId>,
  siteId: string,
) {
  const kit = geometry(scene, siteId);
  const { cube, round, anchors } = kit;
  building(kit, category);
  furnish[faction](kit);
  gate(kit, faction === 'sta' || faction === 'syndicate_88');
  const pickable = kit.finish();
  const blade = new T.MeshLambertMaterial({ color: '#3c4040' });
  const lamp = new T.MeshBasicMaterial({ color: faction === 'sta' ? '#c5ebe8' : '#ffe5a1' });
  for (const x of [-3, 3]) {
    const arm = new T.Mesh(cube, blade);
    arm.position.set(x * 0.94, 3.02, 0);
    arm.scale.set(0.58, 0.07, 0.09);
    scene.add(arm);
    const bulb = new T.Mesh(round, lamp);
    bulb.position.set(x, 2.76, 0);
    bulb.scale.set(0.29, 0.45, 0.29);
    scene.add(bulb);
    const light = new T.PointLight(faction === 'sta' ? 0x88d4df : 0xffb355, dark ? 21 : 11, 7);
    light.position.set(x, 2.54, 0.28);
    scene.add(light);
  }
  let animate: (t: number) => void;
  if (faction === 'muster') {
    const beam = new T.SpotLight(0xffedca, 66, 12, 0.34, 0.5);
    beam.position.set(-6.48, 4.29, 1.96);
    scene.add(beam, beam.target);
    animate = (t) => beam.target.position.set(-2.7 + 3.9 * Math.sin(t * 0.67), 0, 5.3);
  } else if (faction === 'syndicate_88') {
    const silk = new T.MeshBasicMaterial({ color: '#cf5133' });
    const tassel = new T.MeshLambertMaterial({ color: '#8c321f' });
    const lanterns = kit.lanterns.map((position) => {
      const pivot = new T.Group();
      pivot.position.copy(position);
      for (const [y, w, h, mat] of [
        [-0.53, 0.49, 0.58, silk],
        [-0.23, 0.36, 0.13, blade],
        [-0.86, 0.33, 0.13, blade],
        [-1.07, 0.1, 0.31, tassel],
      ] as const) {
        const part = new T.Mesh(round, mat);
        part.position.y = y;
        part.scale.set(w, h, w);
        pivot.add(part);
      }
      const glow = new T.PointLight(0xff4228, 4, 3.6);
      glow.position.y = -0.63;
      pivot.add(glow);
      scene.add(pivot);
      return pivot;
    });
    animate = (t) =>
      lanterns.forEach((l, i) => {
        l.rotation.z = 0.11 * Math.sin(1.65 * t + i * 0.48);
      });
  } else if (faction === 'sta') {
    const indicators = [-1.47, 0, 1.43].map((x) => {
      const m = new T.Mesh(cube, new T.MeshBasicMaterial());
      m.position.set(x, 1.02, 2.88);
      m.scale.set(0.31, 0.1, 0.05);
      scene.add(m);
      return m;
    });
    const tube = new T.Mesh(cube, new T.MeshBasicMaterial({ color: '#c5ebe8' }));
    tube.position.set(0, 3.27, -3.07);
    tube.scale.set(4, 0.11, 0.11);
    scene.add(tube);
    const light = new T.PointLight(0xb0deff, 9, 5);
    light.position.set(0, 3.42, -2.52);
    scene.add(light);
    animate = (t) => {
      indicators.forEach((m, i) =>
        m.material.color.setHex((Math.floor(t * 2) + i) % 4 === 0 ? 0xff9841 : 0x713e21),
      );
      const on = t % 6 > 0.16 || t % 6 < 0.055;
      light.intensity = on ? 9 : 1;
      tube.visible = on;
    };
  } else {
    animate = kitchenEffects(scene, cube, blade, kit.pots);
  }
  return { pickable, anchors, animate };
}

function kitchenEffects(
  scene: T.Scene,
  cube: T.BoxGeometry,
  blade: T.MeshLambertMaterial,
  pots: T.Vector3[],
) {
  const fan = new T.Group();
  fan.position.set(0, 3.55, 0.35);
  const support = new T.Mesh(cube, blade);
  support.position.set(0, 3.91, 0);
  support.scale.set(5.74, 0.21, 0.36);
  const hub = new T.Mesh(cube, blade);
  hub.position.set(0, 3.7, 0.25);
  hub.scale.set(0.32, 0.44, 0.61);
  scene.add(support, hub);
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const mesh = new T.Mesh(cube, blade);
    mesh.scale.set(1.33, 0.07, 0.27);
    mesh.rotation.y = angle;
    mesh.position.set(0.76 * Math.cos(angle), 0, -0.76 * Math.sin(angle));
    fan.add(mesh);
  }
  scene.add(fan);

  const mist = new T.MeshBasicMaterial({
    color: 0xfff5da,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const puff = new T.IcosahedronGeometry(1);
  const steam = Array.from({ length: 10 }, () => {
    const m = new T.Mesh(puff, mist);
    scene.add(m);
    return m;
  });
  function animate(t: number) {
    fan.rotation.y = t * 2.6;
    steam.forEach((m, i) => {
      const f = (i * 0.31 + t * 0.45) % 1;
      m.position.copy(pots[i % pots.length]);
      m.position.x += Math.sin(t + i) * 0.14;
      m.position.y += f * 1.42;
      m.position.z += f * 0.18;
      m.scale.setScalar(0.19 * Math.sin(f * Math.PI));
    });
  }

  return animate;
}
