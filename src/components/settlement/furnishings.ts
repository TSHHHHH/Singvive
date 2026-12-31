import type { Kit } from './geometry';

export function commonFolk(k: Kit) {
  const { box, drum, table, crate, mark, iron, red, wood, sand, canvasGreen, cube } = k;
  // One table still in use. The other has been turned into a makeshift barrier.
  k.turn(-0.37, 0.32, -27 + k.vary(9), () => {
    table(-0.37, 0.32, 3.2, 0.86);
    for (const [x, z] of [
      [-1.29, 1.33],
      [0.45, -0.49],
      [-1.52, -0.58],
    ]) {
      drum(x, 0.22, z, 0.41, 0.43, red);
      drum(x, 0.45, z, 0.49, 0.08, '#a2513c');
    }
    drum(-1.14, 0.99, 0.41, 0.32, 0.1, sand);
    box(0.39, 0.97, 0.26, 0.84, 0.03, 0.56, '#c9bda5', 0.15);
    drum(0, 1.13, 0.13, 0.18, 0.36, iron);
  });
  box(1.58, 0.59, 2.97, 2.78, 1.18, 0.14, wood, -0.34);
  for (const i of [-1, 1]) {
    box(1.58 + i, 0.65, 2.97 + i * 0.35, 0.14, 1.36, 0.21, iron, -0.34);
    box(1.58, 0.63, 3.1, 2.86, 0.18, 0.08, '#a18860', -0.34, cube, i * 0.31);
  }
  crate(-2.35, 0, 3.34, 32 + k.vary(12));
  box(-1.84, 0.19, 4.38, 0.9, 0.34, 0.66, canvasGreen, 0.37);
  k.turn(-5, 0.5, 17 + k.vary(6), () => {
    mark('feed', -5, 2.5, 0.5);
    table(-5, 0.5, 3.3, 1.26);
    for (const x of [-5.76, -4.24]) {
      k.pots.push(k.point(x, 1.8, 0.5));
      drum(x, 1, 0.5, 1, 0.13, iron);
      drum(x, 1.14, 0.5, 0.68, 0.15, '#d36b36');
      drum(x, 1.46, 0.5, 0.92, 0.51, '#647479');
      drum(x, 1.73, 0.5, 1, 0.07, '#999d9c');
      drum(x, 1.77, 0.5, 0.78, 0.02, '#987444');
      box(x, 1.6, 0.5, 1.21, 0.08, 0.13, iron);
    }
  });
  // Sagging tarp stitched from mismatched panels, tied to the counter poles.
  table(-5, -3.5, 3.8, 1.15);
  for (const x of [-6.83, -3.17]) box(x, 1.55, -3.8, 0.1, 3.1, 0.1, iron);
  for (let i = 0; i < 12; i++) {
    const c = ['#505543', '#545645', '#494e3f', '#61604d'][i % 4];
    const x = -7.09 + i * 0.38;
    const y = 2.72 + Math.abs(i - 5) * 0.07;
    const depth = i === 8 ? 1.79 : 2.64 + 0.16 * Math.sin(i);
    box(x, y, -4.98 + depth / 2, 0.4, 0.085, depth, c, 0, cube, i < 5 ? -0.18 : 0.18);
    if (i % 5) box(x, y - 0.11, -4.98 + depth, 0.38, 0.22 + (i % 3) * 0.11, 0.05, c);
    if (i < 4 || i === 9) drum(-6.55 + i * 0.28, 1.12, -3.17, 0.2, 0.35, i % 3 ? red : sand);
  }
  mark('rest', 0.4, 1.8, -3.45);
  for (const x of [-1.6, 0]) {
    k.turn(x, -3.67, x ? 1.5 + k.vary(1) : -4 + k.vary(2), () => {
      box(x, 0.17, -3.67, 1.27, 0.33, 2.96, iron);
      box(x, 0.39, -3.67, 1.24, 0.18, 2.93, sand);
      box(x, 0.51, -3.19, 1.25, 0.1, 1.98, x ? canvasGreen : '#464c51');
      box(x, 0.57, -4.71, 0.91, 0.2, 0.52, '#b3a68f', k.vary(14));
    });
  }
  box(1.48, 0.09, -3.71, 1.1, 0.18, 2.59, canvasGreen, 0.12);
  box(1.55, 0.29, -3.13, 1.01, 0.23, 0.91, wood, -0.27);
  for (const x of [-2.32, 2.32])
    for (let i = 0; i < 10; i++)
      box(x + (i % 2) * 0.07, 1.33, -5.18 + i * 0.31, 0.11, 2.28, 0.32, i % 2 ? '#545440' : '#605f4c');
  mark('trade', 5.6, 2.45, -0.2);
  for (let i = 0; i < 3; i++) {
    box(5.1, 0.25 + i * 0.85, -4.73, 3.9, 0.12, 1.1, wood);
    for (const j of [
      [0, 1, 5],
      [4, 5, 6],
      [0, 2],
    ][i])
      drum(3.6 + j * 0.5, 0.61 + i * 0.85, -4.56, 0.38, 0.55, [canvasGreen, sand, red][(i + j) % 3]);
  }
  for (const x of [3.22, 6.98]) box(x, 1.4, -4.73, 0.13, 2.8, 1.1, iron);
  crate(3.52, 0, -2.89, -12 + k.vary(4));
  crate(4.83, 0, -2.82, 12 + k.vary(6));
  crate(4.8, 0.7, -2.89, -16 + k.vary(9));
  k.turn(5.15, 0, -24 + k.vary(6), () => {
    table(5.15, 0, 3.7, 1.25);
    box(5.15, 0.48, 0.5, 3.55, 0.75, 0.15, canvasGreen);
    box(4.47, 1.13, 0, 1.39, 0.38, 0.75, iron, -0.13);
    box(4.47, 1.34, 0, 1.42, 0.07, 0.79, canvasGreen, -0.13);
    for (const x of [5.64, 5.94, 6.31]) drum(x, 1.16, Math.sin(x * 4) * 0.22, 0.28, 0.44, wood);
  });
}

export function gate(k: Kit, reverse: boolean) {
  const { box, drum, crate, mark, iron, wood, sand, canvasGreen } = k;
  const dir = reverse ? -1 : 1;
  mark('stash', -4.9 * dir, 1.65, 3.75);
  crate(-6.53 * dir, 0, 4.18, dir * (6 + k.vary(5)));
  crate(-6.51 * dir, 0.7, 4.15, dir * (-17 + k.vary(7)));
  crate(-5.25 * dir, 0, 4.38, dir * (-14 + k.vary(6)));
  crate(-4.02 * dir, 0, 3.56, dir * (29 + k.vary(12)));
  for (const x of [-6.65, -5.65]) {
    drum(x * dir, 0.63, 2.81, 0.86, 1.26, '#404b52');
    for (const y of [0.23, 0.98, 1.26]) drum(x * dir, y, 2.81, 0.89, 0.08, iron);
  }
  k.turn(4.6 * dir, 4.04, dir * (-25 + k.vary(5)), () => {
    mark('jobs', 4.6 * dir, 2.5, 4.04);
    for (const x of [3.35, 5.85]) box(x * dir, 1.18, 4.04, 0.14, 2.36, 0.14, iron);
    box(4.6 * dir, 1.56, 4.04, 2.7, 1.42, 0.17, wood);
    box(4.6 * dir, 2.32, 4.04, 2.93, 0.15, 0.55, canvasGreen);
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        box(
          dir * (3.74 + i * 0.57),
          1.55 + (i % 2) * 0.15,
          4.04 + side * 0.1,
          0.47,
          0.73,
          0.035,
          i === 1 ? '#ab8450' : sand,
        );
        for (let j = 0; j < 3; j++)
          box(
            dir * (3.74 + i * 0.57),
            1.71 - j * 0.12 + (i % 2) * 0.15,
            4.04 + side * 0.124,
            0.31,
            0.035,
            0.02,
            iron,
          );
      }
  });
}

function bunk(k: Kit, x: number, z: number, cloth: string) {
  const { box, iron, sand } = k;
  for (const h of [0.45, 1.72]) {
    box(x, h, z, 1.49, 0.17, 3, iron);
    box(x, h + 0.15, z, 1.42, 0.17, 2.94, cloth);
    box(x, h + 0.29, z - 1, 0.98, 0.17, 0.49, sand);
    box(x, h + 0.29, z + 0.44, 1.44, 0.14, 1.8, '#454b3d');
  }
  for (const side of [-1, 1])
    for (const end of [-1, 1]) box(x + 0.71 * side, 1.14, z + 1.46 * end, 0.08, 2.28, 0.08, iron);
  for (let i = 0; i < 5; i++) box(x, 0.35 + i * 0.37, z + 1.45, 1.45, 0.063, 0.08, iron);
}

function radio(k: Kit, x: number, z: number) {
  const { box, iron } = k;
  box(x, 1.18, z, 1.16, 0.51, 0.61, iron);
  box(x - 0.22, 1.22, z + 0.32, 0.45, 0.17, 0.04, '#99a591');
  for (let j = 0; j < 3; j++) box(x + 0.15 + j * 0.12, 1.18, z + 0.32, 0.047, 0.32, 0.04, '#777465');
  box(x + 0.49, 1.93, z, 0.042, 1.22, 0.042, iron);
}

export function cordon(k: Kit) {
  const { box, table, drum, crate, mark, cube, iron, wood, sand, canvasGreen, red } = k;
  // Chicane, striped boom arm and two watch positions.
  for (const side of [-1, 1]) {
    const x = side < 0 ? -0.86 : 1.51;
    k.turn(x, side * 1.12 + 1.66, side * 19 + k.vary(5), () => {
      box(x, 0.53, side * 1.12 + 1.66, 2.67, 1.05, 0.53, '#787669');
      for (let i = 0; i < 5; i++)
        box(
          x - 1.04 + 0.5 * i,
          0.69,
          side * 1.12 + 1.94,
          0.23,
          0.61,
          0.047,
          i % 2 ? iron : '#be8f38',
          0,
          cube,
          -0.42,
        );
    });
  }
  box(-1.93, 0.61, 4.35, 0.38, 1.21, 0.42, iron);
  for (let i = 0; i < 9; i++) box(-1.92 + i * 0.41, 1.27, 4.35, 0.41, 0.19, 0.14, i % 2 ? red : sand);
  for (const x of [-6.48, 6.5]) {
    box(x, 2.16, 1.64, 0.13, 4.32, 0.13, iron);
    box(x, 4.29, 1.64, 1.06, 0.53, 0.46, iron);
    box(x, 4.29, 1.89, 0.94, 0.33, 0.06, '#e1d7b5');
  }
  k.turn(-4.94, -0.74, 19 + k.vary(5), () => {
    mark('escort', -4.79, 2.72, -0.7);
    table(-4.94, -0.74, 3.55, 1.73);
    box(-4.53, 0.97, -0.71, 2.18, 0.035, 1.42, '#bbb59b');
    for (let i = 0; i < 6; i++)
      box(-5.3 + i * 0.31, 1.02, -0.9 + Math.sin(i) * 0.25, 0.15, 0.12, 0.14, i % 2 ? red : iron);
    k.turn(-6.03, -1.02, 16 + k.vary(6), () => radio(k, -6.03, -1.02));
  });
  for (let i = 0; i < 3; i++) crate(-6.45 + i * 1.15, 0, -3.83);
  for (const x of [-6.64, -3.27]) box(x, 1.48, -3.14, 0.09, 2.96, 0.09, iron);
  // Sloping canvas field shelter.
  for (const side of [-1, 1])
    box(-4.96 + side * 0.98, 3.24, -3.12, 2.18, 0.12, 3.66, canvasGreen, 0, cube, -side * 0.4);
  mark('rest', 0, 2.35, -3.41);
  for (const x of [-1.08, 1.08])
    k.turn(x, -3.46, x < 0 ? 3 + k.vary(2) : -8 + k.vary(2), () => bunk(k, x, -3.46, '#93866e'));
  k.turn(4.94, -0.16, -57 + k.vary(8), () => {
    mark('aid', 5, 2.59, -0.45);
    table(4.94, -0.16, 3.32, 1.38);
    box(4.94, 1.03, -0.16, 3.24, 0.16, 1.31, '#acaa97');
    box(6.06, 1.19, -0.16, 0.69, 0.24, 0.92, sand);
    box(3.55, 1.48, 0.76, 0.063, 2.98, 0.063, iron);
    box(3.78, 2.94, 0.76, 0.52, 0.058, 0.058, wood);
    drum(3.99, 2.59, 0.76, 0.24, 0.59, '#8caaa5');
  });
  for (const x of [3.54, 6.74]) box(x, 1.39, -2.88, 0.12, 2.8, 0.12, iron);
  box(5.14, 1.64, -2.88, 3.26, 2.22, 0.09, '#646a5a');
  for (const i of [-1, 1])
    box(5.14, 1.71, -2.81, i > 0 ? 1.18 : 0.35, i > 0 ? 0.35 : 1.18, 0.06, '#ddd8bc');
}

export function circle(k: Kit) {
  const { box, table, drum, crate, mark, cube, iron, wood, sand, red } = k;
  // Tunnel sleepers pitch a pair of ridge tents in the sheltered left bay.
  mark('rest', -5.13, 2.56, -1.74);
  for (const z of [-3.68, -0.28]) {
    k.turn(-5.04, z, z < -1 ? 2 + k.vary(1) : 11 + k.vary(2), () => {
      for (const side of [-1, 1]) {
        box(
          -5.04 + side * 0.88,
          1.04,
          z,
          2.76,
          0.13,
          2.68,
          z < -1 ? '#725737' : '#414e55',
          0,
          cube,
          -side * 0.86,
        );
        box(-5.04 + side * 0.45, 0.55, z + 1.38, 1.38, 0.095, 0.095, sand, 0, cube, -side * 0.86);
      }
      box(-5.04, 2.09, z, 0.13, 0.13, 2.96, iron);
      box(-5.04, 0.12, z, 2.83, 0.16, 2.64, iron);
      box(-5.04, 0.23, z + 0.47, 1.35, 0.14, 1.74, '#89836b');
    });
  }
  mark('intel', 0.25, 2.95, -2.85);
  // Salvaged illuminated rail diagram and dispatch console.
  for (const x of [-1.95, 1.95]) box(x, 1.51, -3.24, 0.16, 3.02, 0.16, iron);
  box(0, 2.15, -3.24, 4.24, 2.29, 0.16, iron);
  box(0, 2.15, -3.12, 3.95, 2.04, 0.08, '#b1b4a3');
  for (const [i, c] of [red, '#315565', '#326653'].entries()) {
    box(0, 1.7 + i * 0.44, -3.04, 3.64, 0.1, 0.039, c, 0, cube, (i - 1) * 0.23);
    for (let j = -2; j <= 2; j++)
      box(j * 0.63, 1.7 + i * 0.44 + j * 0.145 * (i - 1), -3, 0.15, 0.15, 0.065, iron);
  }
  table(0, -2.22, 3.61, 1.19);
  k.turn(-1, -2.15, 20 + k.vary(6), () => radio(k, -1, -2.15));
  for (let i = 0; i < 3; i++) {
    box(i * 0.41 + 0.22, 1.03, -2.14, 0.34, 0.18, 0.68, iron);
    box(i * 0.41 + 0.22, 1.15, -2.14, 0.12, 0.12, 0.14, red);
  }
  mark('trade', 5.21, 2.66, -1.11);
  // Maintenance cage and rows of spare cells.
  for (let i = 0; i < 4; i++) {
    const x = 3.67 + i * 0.87;
    box(x, 1.37, -4.24, 0.84, 2.74, 1.15, '#495257');
    for (let j = 0; j < 4; j++) box(x, 2.42 - j * 0.14, -3.65, 0.56, 0.067, 0.04, iron);
    box(x + 0.24, 1.24, -3.61, 0.078, 0.37, 0.09, sand);
  }
  k.turn(5.12, -0.72, -31 + k.vary(5), () => {
    table(5.12, -0.72, 3.77, 1.36);
    for (let i = 0; i < 4; i++) {
      box(3.84 + i * 0.48, 1.21, -0.69, 0.43, 0.59, 0.61, iron);
      box(3.84 + i * 0.48, 1.42, -0.69, 0.46, 0.12, 0.62, '#a07f3c');
    }
    for (const x of [5.96, 6.45]) drum(x, 1.19, -0.63, 0.44, 0.52, wood);
  });
  crate(5.61, 0, -2.76, -27 + k.vary(10));
  for (let j = 0; j < 3; j++) {
    const x = -1.47 + j * 1.45;
    box(x, 0.62, 1.9, 0.51, 1.24, 1.92, '#656a69');
    box(x, 1.29, 1.9, 0.53, 0.15, 1.94, iron);
    box(x, 1.38, 2.53, 0.34, 0.04, 0.33, '#8b9c91');
    if (j < 2) box(x + 0.59, 0.69, 1.72, 0.81, 0.77, 0.12, '#40575b');
  }
}

export function tong(k: Kit) {
  const { box, table, drum, crate, mark, cube, iron, wood, sand, red } = k;
  // Private card table behind the barrier, beside a small incense altar.
  mark('intel', 5.1, 2.19, -1.12);
  drum(5.11, 0.46, -0.88, 0.52, 0.91, iron);
  drum(5.11, 0.97, -0.88, 2.17, 0.18, '#4b3830');
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.44 + k.vary(0.19);
    const reach = i === 1 ? 1.91 : 1.5 + k.vary(0.09);
    drum(5.11 + reach * Math.cos(a), 0.33, -0.88 + reach * Math.sin(a), 0.61, 0.66, red);
    box(
      5.11 + 0.55 * Math.cos(a),
      1.08,
      -0.88 + 0.55 * Math.sin(a),
      0.28,
      0.035,
      0.43,
      sand,
      -a + k.vary(0.34),
    );
  }
  for (const x of [4.2, 6.18]) k.lanterns.push(k.point(x, 2.95, -4.06));
  table(5.22, -4.03, 3.36, 1.02);
  box(5.22, 1.93, -4.49, 2.52, 2, 0.18, '#502622');
  box(5.22, 2.97, -4.43, 3.21, 0.19, 0.72, wood);
  for (const x of [4.34, 6.1]) {
    box(x, 2.01, -4.27, 0.22, 1.56, 0.09, '#97713d');
    drum(x, 1.24, -3.77, 0.24, 0.59, red);
  }
  drum(5.22, 1.14, -3.88, 0.71, 0.41, '#8c673d');
  for (let i = 0; i < 4; i++)
    box(5.07 + 0.1 * i, 1.68, -3.88, 0.035, 0.74, 0.035, red, 0, cube, i * 0.09 - 0.15);
  for (const x of [-6.36, -5.03, -3.7]) {
    crate(x, 0, -2.25, k.vary(14));
    crate(x, 0.7, -2.25, k.vary(25));
  }
  k.turn(-5.01, 0.42, 25 + k.vary(6), () => {
    mark('trade', -5.04, 2.68, 0.04);
    // Secured exchange window and contraband cases.
    for (const x of [-6.47, -3.56]) k.lanterns.push(k.point(x, 3.06, 0.19));
    table(-5.01, 0.42, 3.88, 1.26);
    box(-5.01, 0.48, 0.96, 3.87, 0.83, 0.12, '#593731');
    for (let i = 0; i < 13; i++) {
      const h = i > 3 && i < 9 ? 1.1 : 2.16;
      box(-6.86 + i * 0.31, 3.1 - h / 2, 0.07, 0.06, h, 0.07, iron);
    }
    box(-5.01, 3.1, 0.07, 4.11, 0.21, 0.19, wood);
    for (let i = 0; i < 3; i++) {
      const x = -6.3 + i * 1.27;
      box(x, 1.08, 0.63, 1.09, 0.31, 0.61, iron);
      box(x, 1.21, 0.63, 1.11, 0.09, 0.64, '#656251');
      for (let j = 0; j < 3; j++) box(x - 0.32 + j * 0.31, 1.33, 0.68, 0.24, 0.16, 0.27, '#96744c');
    }
  });
  mark('rest', 0, 1.89, -3.55);
  k.turn(0, -4.01, -7 + k.vary(2), () => {
    box(0, 0.42, -4.01, 3.74, 0.85, 1.41, '#57352e');
    box(0, 1.04, -4.62, 3.76, 1.23, 0.36, '#462825');
    for (const x of [-1.18, 0, 1.18]) box(x, 0.92, -3.96, 1.13, 0.23, 0.92, '#73453a');
  });
  k.turn(-0.37, -2.08, 21 + k.vary(7), () => {
    table(-0.37, -2.08, 2.26, 0.86);
    radio(k, -0.37, -2.08);
  });
  // Chained gate across the inner approach.
  for (const x of [-1.86, 1.86]) drum(x, 0.75, 1.86, 0.23, 1.5, iron);
  for (let i = -9; i <= 9; i++)
    box(i * 0.2, 0.74 + i * i * 0.007, 1.86, 0.23, 0.089, 0.077, '#786e5b', 0, cube, 0.07 * i);
  crate(1.28, 0, 0.61, -23 + k.vary(13));
  crate(1, 0, 3.14, 38 + k.vary(12));
}
