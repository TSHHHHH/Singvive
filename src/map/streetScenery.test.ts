import { describe, expect, it } from 'vitest';
import { STREET_LIMIT, streetAnchors, streetGeometry, streetScenes } from './streetScenery';

const home = { lat: 1.3, lng: 103.8 };
const visible = () => true;
const line = [[103.799, 1.3], [103.801, 1.3]];
const road = { properties: { kind_detail: 'primary' }, geometry: { type: 'LineString' as const, coordinates: line } };
const anchors = streetAnchors([road]);

describe('street scenery', () => {
  it('deduplicates tile copies and handles both road schemas', () => {
    expect(anchors.length).toBeGreaterThan(0);
    expect(streetAnchors([road, road])).toEqual(anchors);
    expect(streetAnchors([{ properties: { class: 'primary' },
      geometry: { type: 'MultiLineString', coordinates: [[...line].reverse()] } }])).toEqual(anchors);
    expect(streetAnchors([{ ...road, properties: { kind_detail: 'footway' } },
      { ...road, properties: { class: 'primary', brunnel: 'tunnel' } }])).toEqual([]);
  });

  it('hides unseen details and only uses discovered landmarks', () => {
    const site = { ...home, discovered: false, category: 'hospital' as const };
    const normal = streetScenes(anchors, [], home, 450, visible);
    expect(streetScenes(anchors, [site], home, 450, visible)).toEqual(normal);
    expect(streetScenes(anchors, [], home, 10, visible)).toEqual([]);
    expect(streetScenes(anchors, [], home, 450, () => false)).toEqual([]);
    for (const [category, expected] of [['hospital', 'ambulance'], ['industrial', 'truck'], ['police', 'checkpoint']] as const) {
      const scenes = streetScenes(anchors, [{ ...home, category, discovered: true }], home, 450, visible);
      expect(scenes.some(s => s.kind === expected)).toBe(true);
    }
  });

  it('caps scenes and closes every extrusion footprint', () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ ...anchors[0], key: String(i),
      lat: home.lat + (i % 10) * 0.00035, lng: home.lng + Math.floor(i / 10) * 0.00035 }));
    const scenes = streetScenes(many, [], home, 600, visible);
    expect(scenes).toHaveLength(STREET_LIMIT);
    const geometry = streetGeometry(scenes);
    expect(geometry.features.length).toBeGreaterThan(STREET_LIMIT);
    for (const f of geometry.features) {
      const ring = f.geometry.coordinates[0];
      expect(ring.length).toBeGreaterThanOrEqual(5);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      expect(f.properties?.top).toBeGreaterThan(f.properties?.base);
    }
  });

  it('breaks up regular spacing and uses both traffic directions on a long road', () => {
    const long = streetAnchors([{ ...road, geometry: { type: 'LineString',
      coordinates: [[103.8, 1.3], [103.82, 1.3]] } }]);
    const positions = long.map(a => a.lng).sort((a, b) => a - b);
    const gaps = positions.slice(1).map((x, i) => Math.round((x - positions[i]) * 111250));
    expect(new Set(gaps).size).toBeGreaterThan(4);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(24);
    expect(new Set(long.map(a => a.angle)).size).toBe(2);
  });

  it('keeps skid pairs and debris stable, with some clean cars and varied queues', () => {
    const counts = new Set<number>();
    const queues = new Set<number>();
    for (let i = 0; i < 24; i++) {
      const car = { ...anchors[0], key: String(i), kind: 'car' as const };
      const { features } = streetGeometry([car]);
      expect(streetGeometry([car]).features).toEqual(features);
      const skids = features.filter(f => f.geometry.coordinates[0].length > 5);
      counts.add(skids.length);
      if (skids.length) expect(features.some(f => f.properties?.top === 0.055)).toBe(true);
      const queue = streetGeometry([{ ...car, kind: 'queue' }]);
      queues.add(queue.features.filter(f => f.properties?.top === 0.95).length);
    }
    expect(counts).toEqual(new Set([0, 2]));
    expect(queues).toEqual(new Set([2, 3]));
  });
});
