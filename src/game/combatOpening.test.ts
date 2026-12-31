import { afterEach, beforeEach, expect, it } from 'vitest';
import { GAUGE_FULL, TERRAIN } from './combat';
import { openingAction, openingAttack, openingThreat, WINDUP_START } from './combatOpening';
import { cancelPersist } from './persistRun';
import { Rng } from './rng';
import { useGame } from './store';
import type { CombatState } from './types';

function encounter(): CombatState {
  return {
    locationId: 'block', context: { locationId: 'block', grantOnFlee: false, hdbStairs: { dest: 2 } },
    zombie: { templateId: 'runner', name: 'Runner', hp: 60, maxHp: 60, kind: 'zombie',
      speed: 13, armor: 0, defense: 1, attack: 2, damage: 6, infectious: 0 },
    round: 0, log: [], over: false, outcome: null, playerHpSnapshot: 100,
    selectedStance: 'guarded', terrain: TERRAIN.open_ground, awaitingStance: false,
    playerGauge: 0, enemyGauge: GAUGE_FULL - 0.5, acting: null, paused: false, speedIndex: 1, impact: null,
  };
}

const state = useGame.getState;
beforeEach(() => {
  useGame.setState(useGame.getInitialState(), true);
  state().commitCharacter({ name: 'Test', traitIds: [],
    attributes: { strength: 5, dexterity: 5, endurance: 5, perception: 5, wits: 5 } });
  useGame.setState({ phase: 'game', combat: encounter(), _combatRng: new Rng('opening'),
    meters: { ...state().meters, energy: 60 } });
});
afterEach(() => { cancelPersist(); useGame.setState(useGame.getInitialState(), true); });

it('only offers a prop at the actual scene during a warning', () => {
  const c = encounter();
  delete c.context.hdbStairs;
  expect(openingAction(c, 'supermarket')).toBe('trolley');
  expect(openingAction(c, 'mrt')).toBe('gate');
  c.context.roadAmbush = true;
  expect(openingAction(c, 'supermarket')).toBeUndefined();
  c.enemyGauge = WINDUP_START - 1;
  expect(openingThreat(c)).toBeUndefined();
  c.enemyGauge = WINDUP_START;
  c.zombie.templateId = 'shambler';
  expect(openingThreat(c)).toBeUndefined();
});

it('allows a paused interruption once and preserves player initiative', () => {
  state().combatTogglePause();
  state().combatInterrupt();
  state().combatInterrupt();
  expect(state().meters.energy).toBe(55);
  expect(state().combat).toMatchObject({ paused: true, enemyGauge: 0, playerGauge: 0, opening: 'interrupted' });
  expect(openingThreat({ ...state().combat!, enemyGauge: 49 })).toBeUndefined();
});

it('refuses an unaffordable interruption', () => {
  useGame.setState({ meters: { ...state().meters, energy: 4 } });
  const before = state();
  state().combatInterrupt();
  expect(state()).toBe(before);
});

it.each(['guarded', 'aggressive', 'precision'] as const)('resolves a rush automatically in %s', stance => {
  state().combatSetStance(stance);
  state().combatTick(0.05);
  const c = state().combat!;
  expect(c.enemyGauge).toBeCloseTo(0.15 + (stance === 'guarded' ? 0 : 25));
  expect(c.tally?.enemyAttacks).toBe(1);
  expect(openingThreat({ ...c, enemyGauge: 49 })).toBeUndefined();
});

it('applies heavy blows and aim only to the opening roll', () => {
  const c = encounter();
  c.zombie.templateId = 'brute';
  expect(openingAttack(c.zombie, openingThreat(c)).damage).toBe(9);
  c.zombie.templateId = 'human.sta';
  expect(openingAttack(c.zombie, openingThreat(c)).attack).toBe(4);
  expect(c.zombie).toMatchObject({ damage: 6, attack: 2 });
});
