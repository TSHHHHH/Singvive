import type { Feature, FeatureCollection, Geometry, Position, Polygon } from 'geojson';
import type { Poi } from '../game/types';
import { hash01 } from './cityDamage';

// Local metre approximation for Singapore. Keep the same anchors as tiles reload.
const M = 111_250;
const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const LOCAL = new Set(['residential', 'unclassified', 'living_street', 'minor']);
type Point = { lat: number; lng: number };
type Anchor = Point & { key: string; major: boolean; angle: number; room: number };
type Road = { geometry: Geometry; properties: Record<string, unknown> | null };
export const STREET_LIMIT = 28;

export function streetAnchors(roads: readonly Road[]): Anchor[] {
  const anchors = new Map<string, Anchor>();
  for (const road of roads) {
    const p = road.properties;
    if (!p || p.brunnel === 'tunnel' || p.is_tunnel || p.tunnel === 'yes') continue;
    const kind = p.kind_detail ?? p.class;
    const major = MAJOR.has(String(kind)) || (!kind && ['major_road', 'highway'].includes(String(p.kind)));
    if (!major && !LOCAL.has(String(kind)) && (kind || p.kind !== 'minor_road')) continue;
    const g = road.geometry;
    const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        let a = line[i - 1], b = line[i];
        if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) [a, b] = [b, a];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const length = Math.hypot(dx, dy) * M;
        if (length < 13) continue;
        const count = Math.ceil(length / 90);
        for (let j = 0; j < count; j++) {
          const mid = (j + 0.5) / count;
          const key = (a[0] + mid * dx).toFixed(5) + ',' + (a[1] + mid * dy).toFixed(5);
          const room = length / count;
          if (hash01(key, 20) > Math.min(0.86, room / (major ? 54 : 110))) continue;
          // Leave room for the longest queue or tyre trail at either end.
          const shift = (hash01(key, 25) - 0.5) * Math.max(0, room - 24);
          const t = mid + shift / length;
          const angle = Math.atan2(dy, dx) + (hash01(key, 26) < 0.5 ? Math.PI : 0);
          anchors.set(key, { key, lng: a[0] + t * dx, lat: a[1] + t * dy, angle, major, room });
        }
      }
    }
  }
  return [...anchors.values()].sort((a, b) => hash01(a.key, 21) - hash01(b.key, 21));
}

type Scene = Anchor & { kind: 'checkpoint' | 'truck' | 'ambulance' | 'car' | 'queue' | 'barrier' };
type Site = Pick<Poi, 'lat' | 'lng' | 'category' | 'discovered'>;
const distance = (a: Point, b: Point) => Math.hypot(a.lat - b.lat, a.lng - b.lng) * M;

export function streetScenes(anchors: Anchor[], sites: readonly Site[], centre: Point, radius: number,
  inView: (p: Point) => boolean): Scene[] {
  const known = sites.filter(s => s.discovered && ['hospital', 'industrial', 'police'].includes(s.category));
  const scenes: Scene[] = [];
  for (const a of anchors) {
    if (!inView(a) || distance(a, centre) + 12 > radius) continue;
    const separation = 25 + 18 * hash01(a.key, 27);
    if (scenes.some(s => distance(s, a) < separation)) continue;
    // Let ordinary street traffic mix with specialist vehicles near a site.
    let nearest = 32 + 53 * hash01(a.key, 28);
    let kind: Scene['kind'] = a.major && a.room >= 24 && hash01(a.key, 22) < 0.34
      ? 'queue' : hash01(a.key, 23) < 0.16 ? 'barrier' : 'car';
    for (const site of known) {
      const d = distance(a, site);
      if (d >= nearest) continue;
      nearest = d;
      kind = site.category === 'hospital' ? 'ambulance' : site.category === 'industrial' ? 'truck' : 'checkpoint';
    }
    scenes.push({ ...a, kind });
    if (scenes.length >= STREET_LIMIT) break;
  }
  return scenes;
}

const PAINTS = ['#946957', '#768487', '#87816f', '#6a7770', '#934e40', '#a39c89', '#536779'];

/** One set of footprints for flat fills and low extrusions. All dimensions in metres. */
export function streetGeometry(scenes: Scene[]): FeatureCollection<Polygon> {
  const features: Feature<Polygon>[] = [];
  for (const s of scenes) {
    const cos = Math.cos(s.angle), sin = Math.sin(s.angle);
    const point = (x: number, y: number): Position =>
      [s.lng + (x * cos - y * sin) / M, s.lat + (x * sin + y * cos) / M];
    const roll = (salt: number) => hash01(s.key, salt);
    const signed = (salt: number) => 2 * roll(salt) - 1;
    const side = roll(29) < 0.5 ? -1 : 1;
    const lane = side * (0.25 + roll(30) * (s.major ? 1.8 : 0.95));
    const paints = [...PAINTS];
    const paint = (salt: number) => paints.splice(Math.floor(roll(salt) * paints.length), 1)[0];

    function polygon(ring: Position[], base: number, top: number, color: string) {
      features.push({ type: 'Feature', properties: { color, base, top },
        geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } });
    }

    // Rotate each object as a unit so roofs, glass and stripes stay attached.
    function object(x: number, y: number, angle: number) {
      const c = Math.cos(angle), d = Math.sin(angle);
      const corner = (u: number, v: number) => point(x + u*c - v*d, y + u*d + v*c);
      return (u: number, v: number, l: number, w: number, base: number, top: number, color: string) => {
        const a = l / 2, b = w / 2;
        polygon([corner(u-a, v-b), corner(u+a, v-b), corner(u+a, v+b), corner(u-a, v+b)], base, top, color);
      };
    }

    function barrier(x: number, y: number, salt: number) {
      const fallen = roll(salt) < 0.28;
      const box = object(x, y, signed(salt+1) * (fallen ? 1.4 : 0.52));
      const height = fallen ? 0.24 : 1;
      box(0, 0, 0.85, 3.8, 0, height, fallen ? '#997046' : '#c89650');
      for (const d of [-1.2, 0, 1.2]) box(0, d, 0.86, 0.52, height, height + 0.08, '#372f29');
    }

    function car(x: number, y: number, angle: number, salt: number, color = paint(salt)) {
      const box = object(x, y, angle);
      const length = 4.3 + roll(salt+1);
      const wreck = roll(salt+2) < 0.21;
      box(0, 0, length, 2.15, 0, 0.95, wreck ? '#554941' : color);
      box(-0.2, 0, length * 0.63, 1.94, 0.95, 1.32, '#172025');
      if (!wreck) box(-0.4, 0, length * 0.37, 1.84, 1.32, 1.5, color);
      box(0.18 - length / 2, 0, 0.35, 1.85, 0.95, 1, '#924436');
      if (s.kind === 'car' && roll(salt+3) < 0.32) {
        // Open the door towards the road centre.
        object(0, -Math.sign(y) * 1.5, -Math.sign(y) * 0.85)(0, 0, 1.4, 0.21, 0.25, 1.1, color);
      }
    }

    // Two narrow ribbons taper towards the start of a braking manoeuvre.
    const skid = s.kind === 'car' && s.room >= 17 && roll(31) < 0.48;
    const yaw = signed(32) * (skid ? 0.72 : 0.28);
    if (skid) {
      const reach = Math.min(s.room / 2 - 0.6, 7 + 4 * roll(33));
      for (const wheel of [-0.72, 0.72]) {
        const edge = (sign: number) => [0, 0.25, 0.5, 0.75, 1].map(t => {
          const y = lane * (1 - t * t) - Math.sin(yaw) * (1.45 + 3 * t) * (1 - t);
          return point(-1.45 - t * (reach - 1.45), y + wheel + sign * (0.21 - 0.11 * t));
        });
        polygon([...edge(1), ...edge(-1).reverse()], 0, 0.035, '#111416');
      }
    }

    if (skid || roll(34) < (s.kind === 'car' ? 0.26 : 0.68)) {
      const count = 3 + Math.floor(roll(35) * 5);
      const spread = Math.min(s.room / 2 - 1, 8);
      for (let i = 0; i < count; i++) {
        const salt = 100 + i * 5;
        const x = (0.24 + roll(salt) * 0.76) * spread;
        const y = -side * (0.6 + roll(salt+1) * (s.major ? 3.1 : 1.85));
        const size = 0.32 + roll(salt+2) * 0.52;
        object(x, y, roll(salt+3) * Math.PI)(0, 0, size, size * 0.64, 0, 0.055,
          roll(salt+4) < 0.45 ? '#a19a83' : '#64594d');
      }
    }

    const box = object(0, lane, yaw);
    switch (s.kind) {
      case 'ambulance':
        box(0, 0, 6, 2.45, 0, 2.3, '#bcbeb2');
        box(1.6, 0, 0.85, 2.2, 2.3, 2.35, '#334049');
        box(-0.9, 0, 1.8, 0.6, 2.3, 2.4, '#ac4936');
        box(-0.9, 0, 0.6, 1.8, 2.3, 2.41, '#ac4936');
        break;
      case 'truck':
        box(-1.3, 0, 6.4, 2.6, 0, 3.1, '#6b776e');
        box(3.2, 0, 2.4, 2.5, 0, 2.4, '#aa7946');
        break;
      case 'checkpoint':
        barrier(3.4, lane * 0.65, 40);
        car(-2.2, -lane, signed(42) * 0.43, 50, '#667c91');
        if (s.room >= 24 && roll(43) < 0.5) barrier(-7.5, lane, 44);
        break;
      case 'queue':
        if (roll(46) < 0.7) barrier(8.9, lane, 40);
        car(3 + signed(42) * 0.5, side * 1.6, signed(43) * 0.25, 50);
        car(-4 - 2.6 * roll(44), side * 1.55, signed(45) * 0.37, 60);
        if (roll(47) < 0.68) car(signed(48) * 3, -side * 2.1, signed(49) * 0.28, 70);
        break;
      case 'barrier': barrier(0, lane * 0.6, 40); break;
      case 'car': car(0, lane, yaw, 50); break;
    }
  }
  return { type: 'FeatureCollection', features };
}
