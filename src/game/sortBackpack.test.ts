import { afterEach, expect, it } from 'vitest';
import { isLegalTraitBuild, traitBudgetRemaining } from './character';
import { BACKPACK, LOOSE, sortBackpack } from './inventory';
import { cancelPersist } from './persistRun';
import { useGame } from './store';
import type { ItemInstance } from './types';

function item(uid: string, defId: string, overrides: Partial<ItemInstance> = {}): ItemInstance {
  return { uid, defId, container: BACKPACK, x: 0, y: 0, stack: 1, rotated: false, ...overrides };
}

afterEach(() => {
  cancelPersist();
  useGame.setState(useGame.getInitialState(), true);
});

it('only enables the explicit action for the one-point trait and allows Light Pockets', () => {
  const traitIds = ['efficient_packer', 'light_pockets'];
  expect(isLegalTraitBuild(traitIds)).toBe(true);
  expect(traitBudgetRemaining(traitIds)).toBe(0);
  const items = [item('a', 'snacks', { x: 2, y: 1 })];
  for (const ids of [[], traitIds]) {
    useGame.getState().commitCharacter({ name: 'Test', traitIds: ids,
      attributes: { strength: 5, dexterity: 5, endurance: 5, perception: 5, wits: 5 } });
    useGame.setState({ phase: 'game', items });
    expect(useGame.getState().items).toEqual(items);
    useGame.getState().sortBackpack();
    expect(useGame.getState().items[0].x).toBe(ids.length ? 0 : 2);
  }
});

it('tops up the packed stack first, keeping prep, overflow and stash contents separate', () => {
  const stash = item('stash', 'snacks', { container: 'home' });
  const items = [
    item('loose', 'snacks', { container: LOOSE, stack: 5 }),
    item('packed', 'snacks', { stack: 3 }),
    item('other', 'snacks', { container: LOOSE, muddy: true }),
    stash,
  ];
  const result = sortBackpack({ w: 1, h: 1 }, items);
  expect(result).toEqual([{ ...items[0], stack: 2 }, { ...items[1], stack: 6 }, items[2], stash]);
  expect(items[0].stack).toBe(5);
  expect(result[3]).toBe(stash);
});

it('merges packed stacks and rotates loose gear around blocked cells', () => {
  const grid = { w: 3, h: 2, blocked: [[0, 1], [2, 1]] as [number, number][] };
  const gear = item('gear', 'crowbar', { container: LOOSE, condition: 47 });
  const result = sortBackpack(grid, [item('a', 'snacks'), item('b', 'snacks', { x: 2 }), gear]);
  expect(result).toEqual([
    item('a', 'snacks', { x: 1, y: 1, stack: 2 }),
    { ...gear, container: BACKPACK, rotated: true },
  ]);
  expect(sortBackpack(grid, result)).toEqual(result);
});

it('keeps the original layout when greedy rotation would displace packed gear', () => {
  const items = [
    item('a', 'kitchen_knife', { rotated: true }),
    item('b', 'kitchen_knife', { x: 1, y: 1, rotated: true }),
    item('c', 'crowbar', { container: LOOSE }),
  ];
  expect(sortBackpack({ w: 3, h: 2, blocked: [[2, 0], [0, 1]] }, items)).toEqual(items);
});
