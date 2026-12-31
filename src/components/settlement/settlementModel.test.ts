import { expect, it } from 'vitest';
import { Scene } from 'three';
import { FACTION_CONFIG } from '../../game/factions';
import { buildSettlement } from './settlementModel';
import { geometry } from './geometry';

const factions = Object.values(FACTION_CONFIG);
const categories = [...new Set(factions.flatMap((f) => f.outpostCategories))];

it('rotates attached props and pins around the same pivot and restores the room axes', () => {
  const kit = geometry(new Scene(), 'fixture');
  kit.turn(4, 2, 90, () => {
    kit.mark('trade', 5, 1, 2);
    kit.table(5, 2, 1, 1);
    kit.turn(5, 2, -90, () => kit.pots.push(kit.point(5.25, 1, 2)));
  });
  const [table] = kit.finish();
  expect(Array.from(table.instanceMatrix.array.slice(12, 15))).toEqual([4, Math.fround(0.88), 1]);
  expect(kit.anchors.get('trade')?.toArray()).toEqual([4, 1, 1]);
  expect(kit.pots[0].toArray()).toEqual([4.25, 1, 1]);
  expect(kit.point(5, 1, 2).toArray()).toEqual([5, 1, 2]);
});

it.each(factions)('keeps $id furniture stable between visits and varies it by site', ({ id }) => {
  function layout(site: string, night: boolean) {
    return buildSettlement(new Scene(), night, 'school', id, site).pickable.map((part) =>
      Array.from(part.instanceMatrix.array),
    );
  }
  const day = layout('first', false);
  expect(layout('first', true)).toEqual(day);
  expect(layout('second', false)).not.toEqual(day);
});

for (const { id, services } of factions) {
  it.each(categories)('keeps the ' + id + ' services selectable in a %s', (category) => {
    const scene = new Scene();
    const { anchors, pickable, animate } = buildSettlement(scene, false, category, id, 'fixture');
    const expected = new Set([...services, 'jobs', 'stash']);
    expect(new Set(anchors.keys())).toEqual(expected);
    expect(new Set(pickable.map((mesh) => mesh.userData.station))).toEqual(expected);
    animate(1);
    scene.updateMatrixWorld();
    for (const [station, point] of anchors) {
      const parts = pickable.filter((mesh) => mesh.userData.station === station);
      const distances = parts.map((mesh) => {
        mesh.computeBoundingBox();
        return mesh.boundingBox!.distanceToPoint(point);
      });
      expect(Math.min(...distances)).toBeLessThan(2);
    }
  });
}
