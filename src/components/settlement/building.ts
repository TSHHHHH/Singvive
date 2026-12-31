import type { PoiCategory } from '../../game/types';
import type { Kit } from './geometry';

// The shell owns the footprint, wall fixtures and access points. Keep the
// five interior bays clear for any faction, even on a fallback claim.
export function building(k: Kit, category: PoiCategory) {
  const { box, drum, cube, iron, wood, sand, canvasGreen, red } = k;
  // Cutaway slab, tiled apron, painted structural columns and service core.
  box(0, -0.52, 0, 16.4, 0.74, 12.4, '#292929');
  box(0, -0.16, 0, 16.5, 0.18, 12.5, '#4e4e4a');
  for (let i = -4; i < 4; i++)
    for (let j = -3; j < 3; j++)
      box(
        i * 2 + 1,
        -0.06,
        j * 2 + 1,
        1.985,
        0.12,
        1.985,
        category === 'mrt' ? '#55595b' : (i + j) % 2 ? '#65635e' : '#696664',
      );
  for (const x of [-7.4, -2.6, 2.6, 7.4])
    for (const z of [-5.4, 0, 5.4]) {
      const h = z > 4 ? 1.1 : 3.65;
      box(x, h / 2, z, 0.52, h, 0.52, '#99968b');
      box(
        x,
        0.44,
        z,
        0.54,
        0.88,
        0.54,
        category === 'school' ? '#806334' : category === 'police' ? '#34465b' : canvasGreen,
      );
      box(x, h + 0.04, z, 0.72, 0.13, 0.72, iron);
      if (z < 4) box(x, 1.05, z, 0.54, 0.09, 0.54, '#9d8551');
    }

  if (category === 'mrt') {
    // Abandoned rolling stock behind a broken run of platform screen doors.
    box(0, -0.55, -6.88, 16.3, 0.6, 2.56, iron);
    for (const z of [-7.5, -6.3]) box(0, -0.19, z, 16.4, 0.16, 0.12, '#777572');
    box(-0.58, 1.46, -6.87, 14.85, 3.08, 2.12, '#979890');
    box(-0.58, 3.09, -6.87, 14.92, 0.21, 2.17, '#565a5b');
    box(-0.58, 1.14, -5.78, 14.85, 0.22, 0.09, red);
    for (const x of [-5.6, -0.65, 4.3]) {
      for (const dir of [-1, 1]) {
        box(x + dir * 0.53, 1.42, -5.74, 1.02, 2.81, 0.12, iron);
        box(x + dir * 0.53, 1.42, -5.65, 0.92, 2.69, 0.08, '#777b79');
        box(x + dir * 0.53, 1.83, -5.59, 0.66, 1.32, 0.05, '#1b292e');
        box(x + dir * 1.74, 1.96, -5.74, 1.16, 1.17, 0.12, '#1e2b31');
        box(x + dir * 1.74, 2.4, -5.66, 1.13, 0.06, 0.05, '#748891');
      }
      box(x, 3.3, -6.88, 2.38, 0.26, 1.29, '#545552');
      for (let i = 0; i < 8; i++) box(x - 0.83 + i * 0.24, 3.45, -6.88, 0.11, 0.055, 1.12, iron);
    }
    for (let i = -7; i <= 7; i++) {
      box(i, 0.027, 5.22, 0.97, 0.045, 0.24, '#b69447');
      if (i === 0 || i === 1 || i === -4) continue;
      box(i, 0.61, 5.8, 0.94, 1.2, 0.14, '#394649');
      box(i, 1.21, 5.8, 0.98, 0.1, 0.18, '#979994');
      box(i, 0.65, 5.91, 0.085, 1.2, 0.09, iron);
    }
    for (const x of [-7.4, 7.4]) {
      box(x, 2.56, 0, 0.59, 0.41, 0.6, red);
      box(x, 3.2, 0, 0.58, 0.36, 2.14, iron);
    }
  } else {
    box(0, 3.53, -5.4, 15, 0.45, 0.48, '#88867f');
    box(0, 1.46, -5.74, 15.5, 2.92, 0.18, '#545452');

    for (const x of [-7.8, 7.8])
      for (const z of [-3, 3]) {
        box(x, 0.37, z, 0.19, 0.74, 5.4, '#5d5b54');
        for (let i = 0; i < 4; i++) box(x, 0.8 + i * 0.18, z, 0.12, 0.075, 5.4, canvasGreen);
      }

    if (category === 'school') {
      // Half court and backboard below a row of louvred classroom windows.
      for (const x of [-5.12, 5.12]) {
        box(x, 2.05, -5.6, 4, 1.72, 0.1, iron);
        for (let i = 0; i < 7; i++) box(x, 1.36 + i * 0.225, -5.49, 3.89, 0.09, 0.19, '#707874');
        box(x, 2.1, -5.4, 0.09, 1.73, 0.1, sand);
      }
      box(0, 3.03, -5.35, 2.98, 1.77, 0.11, '#b8ad90');
      for (const side of [-1, 1]) {
        box(side * 0.57, 2.96, -5.26, 0.08, 0.8, 0.08, red);
        box(0, 2.96 + side * 0.4, -5.26, 1.21, 0.08, 0.08, red);
        box(side * 2.12, 0.02, -2.37, 0.086, 0.025, 6.4, sand);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        box(0.46 * Math.cos(a), 2.56, -4.74 + 0.46 * Math.sin(a), 0.08, 0.08, 0.2, red, -a);
        box(2.12 * Math.cos(a), 0.02, 0.79 + 2.12 * Math.sin(a), 0.09, 0.025, 0.84, sand, -a);
      }
      box(0, 0.02, 3.73, 15.7, 0.025, 0.08, sand);
    } else if (category === 'police') {
      // Holding cells with sliding bars and a heavy service door.
      for (const x of [-4.98, 4.98]) {
        box(x, 1.52, -5.58, 3.92, 2.97, 0.12, '#171a1f');
        for (let j = 0; j < 12; j++) box(x - 1.83 + j * 0.33, 1.55, -5.46, 0.095, 3, 0.14, '#70787e');
        for (const y of [0.35, 2.16, 2.94]) box(x, y, -5.34, 4, 0.12, 0.15, '#474d54');
      }
      box(0, 1.51, -5.5, 2.55, 3, 0.24, '#344251');
      box(0, 2.19, -5.31, 1.46, 0.39, 0.19, iron);
      box(0, 3.76, -5.4, 4.81, 0.48, 0.64, '#374762');
      for (const x of [-1.73, 1.73]) box(x, 3.76, -5.05, 0.75, 0.19, 0.1, sand);
      for (let i = 0; i < 12; i++) box(-5.5 + i, 0.02, 4.97, 0.56, 0.02, 0.14, '#bb9147');
    } else if (category === 'industrial') {
      // Roller shutters, an overhead gantry and a suspended chain hoist.
      for (let i = 0; i < 18; i++)
        box(0, 0.15 + i * 0.19, -5.56, 13.9, 0.17, 0.11, i % 2 ? '#494b49' : '#585854');
      for (const x of [-7.31, 7.31]) {
        box(x, 2.5, -2.1, 0.45, 5, 0.47, '#764a30');
        box(x - Math.sign(x) * 1.12, 4.03, -2.1, 3.02, 0.22, 0.24, iron, 0, cube, x > 0 ? -0.7 : 0.7);
      }
      box(0, 5, -2.1, 15.17, 0.5, 0.44, '#95652f');
      box(0, 5.29, -2.1, 15.32, 0.1, 0.66, iron);
      box(3.41, 4.76, -2.1, 1.15, 0.87, 0.83, iron);
      for (const x of [3.18, 3.62]) box(x, 3.57, -2.1, 0.052, 1.6, 0.052, iron);
      box(3.4, 2.75, -2.1, 0.59, 0.38, 0.39, '#a77932');
      for (let i = 0; i < 12; i++) box(-4.38 + i * 0.8, 0.025, 4.98, 0.39, 0.03, 0.43, '#a5803e', 0.49);
    } else if (category === 'supermarket') {
      // Bank of dead chillers and aisle signs.
      for (let i = 0; i < 9; i++) {
        const x = -6.46 + i * 1.61;
        box(x, 1.59, -5.52, 1.54, 3.12, 0.29, '#343937');
        for (let j = 0; j < 5; j++) box(x, 0.52 + j * 0.48, -5.26, 1.42, 0.054, 0.31, '#7a7970');
        box(x, 2.89, -5.28, 1.54, 0.43, 0.31, i < 5 ? '#633f30' : '#535d43');
        if (i % 3) box(x + 0.59, 1.61, -5.04, 0.09, 0.71, 0.08, sand);
      }
      for (const x of [-3.7, 3.7]) {
        box(x, 3.82, 0, 1.81, 0.68, 0.26, red);
        box(x, 3.82, 0.15, 1.27, 0.09, 0.07, sand);
      }
    } else if (category === 'foodcourt') {
      for (let i = 0; i < 6; i++) box(-5.1, 1.52 + i * 0.21, -5.5, 3.5, 0.12, 0.22, iron);
      for (const sign of [-1, 1]) box(-5.1, 2.04, -5.29, 3.55, 0.23, 0.12, wood, 0, cube, sign * 0.39);
      for (let i = 0; i < 4; i++) {
        box(3.41 + i, 2.88, -5.54, 0.93, 0.94, 0.15, i % 2 ? red : canvasGreen);
        for (let j = 0; j < 3; j++) box(3.41 + i, 3.1 - j * 0.21, -5.43, 0.59, 0.052, 0.06, sand);
      }
    } else {
      // Residential void deck, also the neutral fallback for a former outpost.
      for (const x of [-4.96, 0, 4.96]) {
        box(x, 1.52, -5.51, 2.88, 3.03, 0.22, iron);
        for (const side of [-1, 1]) box(x + side * 0.61, 1.45, -5.35, 1.17, 2.86, 0.12, '#626969');
        box(x, 3.24, -5.07, 0.82, 0.26, 0.13, '#18191a');
        drum(x + 1.85, 1.87, -5.29, 0.21, 3.72, '#87543b');
      }
      for (const x of [-7.48, 7.48]) {
        box(x, 3.67, -2.42, 0.58, 0.36, 6.7, '#777771');
        for (const offset of [-0.13, 0.13]) {
          box(x + offset, 3.67, 1.12, 0.05, 0.05, 0.47, iron);
        }
      }
    }
    for (let i = 0; i < 32; i++) {
      const x = 1.65 + Math.sin(i * 3.8) * 1.02;
      box(x, 2 + Math.cos(i * 1.72) * 0.79, -5.62, 0.06 + (i % 4) * 0.03, 0.1, 0.04, iron);
    }
  }
  // A scavenged sheet-metal perimeter, uneven repairs and exposed rebar.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      if ((i + side) % 5 === 0) continue;
      const h = 1.45 + Math.sin(i * 2.3 + side) * 0.54;
      box(
        side * 7.92,
        h / 2,
        i * 0.78 - 5.44,
        0.1,
        h,
        0.77,
        [iron, '#55534b', '#674939', '#444748'][i % 4],
        0.13 * Math.sin(i),
      );
    }
    for (let i = 0; i < 3; i++) {
      box(
        side * 7.67,
        0.96 + i * 0.44,
        -3,
        4.72,
        0.17,
        0.13,
        wood,
        Math.PI / 2,
        cube,
        i % 2 ? -0.23 : 0.23,
      );
      box(side * 7.4 + 0.13 * i - 0.13, 1.44, 5.4, 0.045, 0.7, 0.045, iron, 0, cube, 0.23 * (i - 1));
    }

    if (category === 'mrt') continue;
    // Staggered sandbags leave a narrow dogleg at the entrance.
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 6 - row; i++) {
        const x = side * (1.24 + i * 1.04 + row * 0.45);
        box(
          x,
          row * 0.31 + 0.16,
          5.79 + Math.sin(i + side) * 0.13,
          1.05,
          0.32,
          0.66,
          ['#776d51', '#575541', '#69614e'][(row + i) % 3],
          Math.sin(x) * 0.13,
        );
      }
    }
  }

  if (category !== 'mrt') {
    // Broken road lip, concrete fragments and a dark trail through the gap.
    for (let i = 0; i < 18; i++) {
      box(i * 0.92 - 7.82, -0.46, 6.45, 0.93, 0.6, 0.92 + 0.44 * Math.sin(i * 2.6), '#373737');
    }
    for (let i = 0; i < 70; i++) {
      const x = Math.sin(i * 7.75) * 7.89;
      const size = 0.08 + (i % 6) * 0.055;
      box(
        x,
        -0.13,
        6.49 + Math.sin(i * 4.4) * 0.31,
        size,
        size * 0.58,
        size * 0.8,
        i % 3 ? '#55524b' : iron,
        i,
        cube,
        i * 0.65,
      );
    }
    for (let i = 0; i < 34; i++) {
      const z = 6.06 - i * 0.104;
      box(
        0.38 * Math.sin(i * 7) - i * 0.028,
        0.011,
        z,
        i % 3 ? 0.12 : 0.32,
        0.012,
        0.1 + (i % 5) * 0.07,
        i % 2 ? '#50241e' : '#402321',
        i * 0.12,
      );
    }
  }
  for (let i = 0; i < 42; i++) {
    const x = 6.95 * Math.sin(i * 3.96);
    const z = 4.92 * Math.cos(i * 1.37);
    box(x, 0.016, z, 0.13 + (i % 4) * 0.06, 0.016, 0.34, i % 4 ? '#46433e' : sand, i);
  }
}
