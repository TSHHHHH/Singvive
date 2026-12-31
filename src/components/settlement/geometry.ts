import * as T from 'three';
import { Rng } from '../../game/rng';
import type { FactionService } from '../../game/types';

export type Station = FactionService | 'jobs' | 'stash';
export type Kit = ReturnType<typeof geometry>;
// Dimensions in metres. Batch rigid pieces by shape and station so a whole
// facility can be picked and highlighted without hundreds of draw calls.
export function geometry(scene: T.Scene, siteId: string) {
  const rng = new Rng('settlement:' + siteId);
  const vary = (range: number) => (rng.next() * 2 - 1) * range;
  // Bake each group's pivot into the instances, including nested props.
  // Angles here are in degrees so layout ranges are easy to tune.
  let frame = new T.Matrix4();
  function turn(x: number, z: number, degrees: number, draw: () => void) {
    const parent = frame;
    frame = parent
      .clone()
      .multiply(new T.Matrix4().makeTranslation(x, 0, z))
      .multiply(new T.Matrix4().makeRotationY(T.MathUtils.degToRad(degrees)))
      .multiply(new T.Matrix4().makeTranslation(-x, 0, -z));
    draw();
    frame = parent;
  }
  const point = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyMatrix4(frame);
  const pots: T.Vector3[] = [];
  const lanterns: T.Vector3[] = [];
  const cube = new T.BoxGeometry();
  const round = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  const batches = new Map<
    string,
    { shape: T.BufferGeometry; matrices: T.Matrix4[]; colors: T.Color[]; station?: Station }
  >();
  const transform = new T.Object3D();
  const anchors = new Map<Station, T.Vector3>();
  function mark(id: Station, x: number, y: number, z: number) {
    station = id;
    anchors.set(id, point(x, y, z));
  }
  let station: Station | undefined;
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    yaw = 0,
    shape: T.BufferGeometry = cube,
    tilt = 0,
  ) {
    const key = shape.uuid + station;
    let batch = batches.get(key);
    if (!batch) {
      batch = { shape, matrices: [], colors: [], station };
      batches.set(key, batch);
    }
    transform.position.set(x, y, z);
    transform.rotation.set(0, yaw, tilt, 'YXZ');
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    batch.matrices.push(transform.matrix.clone().premultiply(frame));
    batch.colors.push(new T.Color(color));
  }
  const drum = (x: number, y: number, z: number, w: number, h: number, c: string) =>
    box(x, y, z, w, h, w, c, 0, round);
  const iron = '#262729',
    canvasGreen = '#424b43',
    sand = '#a99d86',
    wood = '#73553e',
    red = '#813b2f';
  function table(x: number, z: number, w: number, d: number) {
    box(x, 0.88, z, w, 0.13, d, sand);
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        box(x + i * (w / 2 - 0.12), 0.43, z + j * (d / 2 - 0.12), 0.09, 0.86, 0.09, iron);
  }
  function crate(x: number, y: number, z: number, angle = vary(6)) {
    turn(x, z, angle, () => {
      box(x, y + 0.34, z, 1, 0.68, 0.82, wood);
      for (const i of [-1, 1]) box(x + i * 0.34, y + 0.34, z, 0.085, 0.7, 0.85, sand);
      box(x, y + 0.39, z + 0.416, 0.3, 0.2, 0.02, '#c2b99e');
    });
  }

  function finish() {
    const pickable: T.InstancedMesh<T.BufferGeometry, T.MeshLambertMaterial>[] = [];
    for (const b of batches.values()) {
      const mesh = new T.InstancedMesh(b.shape, new T.MeshLambertMaterial(), b.colors.length);
      b.matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, b.colors[i]);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.station = b.station;
      scene.add(mesh);
      if (b.station) pickable.push(mesh);
    }

    return pickable;
  }
  return {
    turn,
    vary,
    point,
    pots,
    lanterns,
    box,
    drum,
    crate,
    table,
    cube,
    round,
    iron,
    sand,
    canvasGreen,
    red,
    wood,
    anchors,
    mark,
    finish,
  };
}
