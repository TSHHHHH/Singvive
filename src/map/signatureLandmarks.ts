import type { DestructionTier } from '../game/types';
import { mixHex, toLngLatRing, type LngLatPair } from './geo';
import { RUIN_COLORS, type RuinPiece } from './ruinModel';

const ESPLANADE = 'way/97582570';
const PEOPLES_PARK = 'way/44414589';
const MERLION = 'way/182819157';
const DRAGON = 'way/657833523';

export function hasSignatureModel(id: string | number) {
  return id === ESPLANADE || id === PEOPLES_PARK || id === DRAGON || id === MERLION;
}

// The two OSM hall footprints flank the concourse (way/97582570).
const halls = [
  { lat: 1.289372, lng: 103.855184, angle: 28 },
  { lat: 1.290207, lng: 103.855538, angle: 112 },
];

export function isEsplanadeHall(id: string, lat: number, lng: number) {
  return id === ESPLANADE && halls.some(h => Math.hypot(lat - h.lat, lng - h.lng) < 0.00026);
}

type Piece = RuinPiece & { finish: string };
type Site = { id: string; lat: number; lng: number; outline?: ReadonlyArray<readonly [number, number]> };

export function signaturePieces(site: Site, tier: DestructionTier): Piece[] {
  const pieces: Piece[] = [];
  let origin = site;
  let angle = 0;
  function piece(points: LngLatPair[], base: number, top: number, finish: string, kind: RuinPiece['kind'] = 'shell') {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const east = 111320 * Math.cos(origin.lat * Math.PI / 180);
    const ring = points.map(([x, y]): LngLatPair => [
      origin.lng + (x * cos - y * sin) / east,
      origin.lat + (x * sin + y * cos) / 111320,
    ]);
    ring.push(ring[0]);
    pieces.push({ poly: [ring], base, top, kind, finish: mixHex(finish, RUIN_COLORS.shell, tier * 0.11) });
  }
  function box(x: number, y: number, w: number, d: number, base: number, top: number, color: string) {
    piece([[x,y],[x+w,y],[x+w,y+d],[x,y+d]], base, top, color);
  }
  if (site.id === ESPLANADE) {
    if (site.outline) pieces.push({ poly: [toLngLatRing(site.outline)], base: 0, top: 8, kind: 'shell', finish: '#575653' });
    for (const [hall, centre] of halls.entries()) {
      origin = { ...site, ...centre };
      angle = centre.angle * Math.PI / 180;
      const sectors = 16;
      // Concentric courses of glass with raised triangular sunshades.
      const point = (step: number, radius: number): LngLatPair => [
        50 * radius * Math.cos(step * 2 * Math.PI / sectors),
        30 * radius * Math.sin(step * 2 * Math.PI / sectors),
      ];
      for (let band = 0; band < 5; band++) {
        const outer = Math.cos(band * Math.PI / 10);
        const inner = band === 4 ? 0 : Math.cos((band + 1) * Math.PI / 10);
        const base = band === 0 ? 0 : 9 + 23 * Math.sin(band * Math.PI / 10);
        const top = 9 + 23 * Math.sin((band + 1) * Math.PI / 10);
        for (let s = 0; s < sectors; s++) {
          const a = point(s, outer), b = point(s + 1, outer), c = point(s + 1, inner), d = point(s, inner);
          const breach = hall === 0 && tier >= 2 && s < (tier === 3 ? 6 : 3) && band >= (tier === 3 ? 0 : 2);
          if (breach) {
            if (s % 2 === 0) piece([a, point(s + 0.14, outer), point(s + 0.14, inner), d], base, top, '#725f50', 'steel');
            continue;
          }
          piece(inner ? [a,b,c,d] : [a,b,c], base, top, '#43565b', 'glass');
          piece([point(s + 0.08, outer), point(s + 0.92, outer), point(s + 0.5, inner)], top, top + 1.6, '#a29e87');
        }
      }
    }
  } else if (site.id === PEOPLES_PARK) {
    angle = -56 * Math.PI / 180;
    if (site.outline) pieces.push({ poly: [toLngLatRing(site.outline)], base: 0, top: 16, kind: 'shell', finish: '#767749' });
    box(-49,-19,98,40,15,22,'#959452');
    // The long ochre slab has green horizontal galleries. A missing end
    // reveals the concrete floor plates and columns in the same bay.
    const intact = tier === 3 ? 54 : tier === 2 ? 69 : 80;
    box(-40,-9,intact,18,22,99,'#b39a52');
    for (let z = 24; z < 99; z += 4) {
      box(-40.4,-9.5,intact + 0.8,19,z,z + 0.9,'#697653');
      if (intact < 80 && z < (tier === 3 ? 66 : 87)) {
        box(intact-40,-8,79-intact,16,z,z+0.6,'#858070');
      }
    }
    if (intact < 80) for (const y of [-7,6]) box(36,y,1,1,22,tier === 3 ? 67 : 88,'#796952');
    box(-40,-5,6,10,99,103,'#93915d');
  } else if (site.id === MERLION) {
    angle = 18 * Math.PI / 180; // Faces out across Marina Bay.
    const limestone = '#e4dfca', mane = '#c9c5b1', shadow = '#706f65';
    function oval(x: number, y: number, rx: number, ry: number, base: number, top: number, color: string) {
      const ring = Array.from({ length: 14 }, (_, i): LngLatPair => {
        const a = i * Math.PI / 7;
        return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
      });
      piece(ring, base, top, color);
    }
    oval(-0.12, 0, 2.25, 1.68, 0, 0.53, '#7a8d8c');
    oval(-0.12, 0, 2.04, 1.50, 0.53, 0.85, '#acb8ae');
    // Offset courses give the fish body its backward curl. Overlapping
    // scallops catch the light along both flanks.
    for (let row = 0; row < 7; row++) {
      const x = -0.78 + 0.23 * row;
      const radius = 0.59 + row * 0.075;
      const z = 0.85 + row * 0.59;
      oval(x, 0, radius + 0.27, radius, z, z + 0.60, limestone);
      for (const side of [-1, 1]) {
        for (const dx of [-0.40, 0.12, 0.58]) {
          if (tier === 3 && side === -1 && dx < 0.5 && row < 4) continue;
          oval(x + dx, side * radius * 0.83, 0.31, 0.18, z + 0.19, z + 0.48, '#b9c2b7');
        }
      }
    }
    for (const side of [-1, 1]) {
      const tip = tier >= 2 && side === -1 ? 1.35 : 2.2;
      piece([[-0.7,0],[-1.35,0.88*side],[-2.12,1.18*side],[-1.91,0.38*side]],0.65,tip,mane);
    }
    // A layered mane frames a forward-projecting jaw, open mouth and nose.
    oval(0.12,0,1.4,1.12,4.72,6.42,mane);
    oval(0.18,0,1.33,1.16,6.40,7.67,limestone);
    oval(0.1,0,1.09,0.99,7.65,8.21,limestone);
    for (const side of [-1, 1]) {
      for (let lock = 0; lock < 4; lock++) {
        if (tier === 3 && side === -1 && lock < 3) continue;
        const x = -1.04 + lock * 0.42;
        const y = side * (0.72 + 0.11 * lock);
        const bottom = 4.52 + lock * 0.24, height = 7.30 + lock * 0.10 - bottom;
        for (let band = 0; band < 4; band++) {
          const t = band / 3, cx = x - (1 - t) * 0.51;
          const width = 0.12 + 0.25 * t;
          oval(cx, y, width, 0.16 + 0.16*t, bottom + height*band/4,
            bottom + height*(band+1)/4, lock % 2 ? mane : limestone);
        }
      }
      if (tier < 2 || side > 0) oval(-0.04,side*0.79,0.38,0.27,7.72,8.60,mane);
      oval(0.80,side*1.01,0.25,0.16,7.26,7.57,'#524f46');
    }
    oval(1.09,0,0.89,0.72,5.56,6.02,limestone);
    oval(1.43,0,0.49,0.54,5.99,6.66,shadow);
    oval(1.37,0,0.89,0.77,6.55,7.12,limestone);
    oval(1.87,0,0.38,0.51,7.04,7.32,'#918f80');
    if (tier < 2) {
      // A static arc needs no animation or particle work during travel.
      const steps = 40;
      const height = (u: number) => 6.32 - 6.12 * u * u;
      for (let step = 0; step < steps; step++) {
        const t = step / steps, end = (step + 1) / steps;
        box(1.89 + 6.4*t,-0.13,6.4/steps+0.04,0.26,height(end)-0.12,height(t)+0.12,'#a6c3c2');
      }
    }
  } else if (site.id === DRAGON) {
    angle = 35 * Math.PI / 180;
    // Low arched spine, mosaic head with a projecting snout and twin horns.
    // A narrow walkway runs through the hoops. Collapsed bays lose the
    // walkway too, leaving both broken ends visible.
    box(-5.45,-0.38,tier >= 2 ? 2.65 : 7.6,0.76,0.35,0.55,'#806b57');
    if (tier >= 2) box(-0.7,-0.38,2.7,0.76,0.35,0.55,'#806b57');
    const ribs = ['#a45f45','#ac7841','#767e54','#63878a'];
    for (let i = 0; i < 9; i++) {
      if (tier >= 2 && i >= 3 && i <= tier + 1) continue;
      const x = -5.4 + i * 0.9, h = 1.4 + 0.1 * i;
      for (const y of [-0.78,0.5]) box(x,y,0.34,0.28,0,h-0.25,ribs[i % 4]);
      for (const y of [-0.65,0.31]) box(x,y,0.34,0.34,h-0.25,h,ribs[i % 4]);
      box(x,-0.43,0.34,0.86,h,h+0.22,ribs[i % 4]);
    }
    box(1.8,-0.7,1.4,1.4,0,3.5,'#af6847');
    piece([[1.6,-0.95],[3.35,-1],[4.65,-0.52],[4.65,0.52],[3.35,1],[1.6,0.95]],2.9,4,'#c77a50');
    // A tiled slide descends from the head beside the tunnel.
    for (let step = 0; step < 7; step++) {
      const z = 2.65 - step * 0.34;
      box(1.65,0.7+step*0.48,1.18,0.50,z-0.3,z,'#b8936b');
      for (const x of [1.5,2.83]) box(x,0.7+step*0.48,0.18,0.50,z-0.3,z+0.34,'#a76646');
    }
    box(3.5,-0.62,1.35,1.24,2.6,2.82,'#a25c40');
    for (const y of [-1,0.84]) {
      box(2.92,y,0.45,0.16,3.55,3.86,'#363b36');
      box(1.8,y,0.45,0.2,3.85,4.65,'#b98555');
    }
  }
  return pieces;
}
