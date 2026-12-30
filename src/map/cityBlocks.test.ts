import type { Feature, Polygon } from 'geojson';
import { expect, it } from 'vitest';
import { cityBlocks } from './cityBlocks';

function polygon(id: number, x: number, w: number, height: number, part = false, base = 0): Feature<Polygon> {
  return { type: 'Feature', id, properties: { kind: part ? 'building_part' : 'building', height, min_height: base },
    geometry: { type: 'Polygon', coordinates: [[[x, x], [x + w, x], [x + w, x + w], [x, x + w], [x, x]]] } };
}

it('groups tower fragments with the smallest containing podium before checking collapse height', () => {
  const tower = polygon(3, 0.0003, 0.0001, 95, true);
  const podium = polygon(2, 0.0002, 0.0005, 4);
  const blocks = cityBlocks([tower, polygon(1, 0, 0.001, 8), podium, tower, podium]);
  expect(blocks).toContainEqual({ id: 2, h: 95, shape: 3, members: [2, 3] });
  expect(blocks).toHaveLength(2);
});

it('keeps ground-standing parts in courtyards independent and skips isolated elevated decks', () => {
  const parent = polygon(1, 0, 0.001, 20);
  parent.geometry.coordinates.push(polygon(4, 0.0002, 0.0006, 0).geometry.coordinates[0]);
  const blocks = cityBlocks([parent, polygon(2, 0.0003, 0.0001, 70, true), polygon(3, 0.003, 0.0001, 80, true, 72)]);
  expect(blocks.map(b => b.id)).toEqual([1, 2]);
});

it('identifies enclosed roofs and walls, preserving taller towers and exposed wings', () => {
  const shells = new Map<number | string, number | string>();
  const outer = polygon(1, 0, 0.001, 15);
  cityBlocks([
    polygon(2, 0, 0.0005, 15), polygon(3, 0, 0.0006, 14, true),
    polygon(4, 0, 0.0006, 24, true), polygon(5, 0.0008, 0.0004, 15), outer,
  ], shells);
  expect(shells).toEqual(new Map([[2, 1], [3, 1]]));
});

it('separates partially overlapping roofs only at matching elevations', () => {
  const shells = new Map<number | string, number | string>();
  const overlaps = new Map<number | string, number | string>();
  cityBlocks([polygon(1, 0, 0.001, 15), polygon(2, 0.0006, 0.0006, 15),
    polygon(3, -0.0002, 0.0006, 20)], shells, overlaps);
  expect(shells.size).toBe(0);
  expect(overlaps).toEqual(new Map([[2, 1]]));
});

it('keeps fragments outside a shell or spanning a courtyard and breaks duplicate ties consistently', () => {
  const shells = new Map<number | string, number | string>();
  const outer = polygon(1, 0, 0.001, 15);
  outer.geometry.coordinates.push(polygon(9, 0.0004, 0.0002, 0).geometry.coordinates[0]);
  const copy = { ...outer, id: 2 };
  for (const pair of [[copy, outer], [outer, copy]]) {
    cityBlocks([...pair, polygon(3, 0.0001, 0.0007, 10), polygon(4, 0, 0.0001, 10),
      polygon(4, 0.002, 0.0001, 10)], shells);
    expect(shells).toEqual(new Map([[2, 1]]));
  }
});
