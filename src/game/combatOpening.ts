import { GAUGE_FULL } from './combat';
import type { CombatState, Enemy, PoiCategory } from './types';

export const INTERVENTION_COST = 5;
export const WINDUP_START = GAUGE_FULL * 0.25;

type Signature = 'rush' | 'smash' | 'aim';
const signatures: Partial<Record<string, Signature>> = {
  runner: 'rush', stalker: 'rush', dog: 'rush',
  brute: 'smash', hulk: 'smash', wild_boar: 'smash', abomination: 'smash',
};

export function openingThreat(c: CombatState): Signature | undefined {
  if (c.over || c.awaitingStance || c.opening || c.enemyGauge < WINDUP_START) return;
  return signatureFor(c.zombie);
}

export function signatureFor(enemy: Enemy): Signature | undefined {
  const id = enemy.templateId;
  if (id?.startsWith('human.')) return 'aim';
  return id ? signatures[id] : undefined;
}

export function followUpGauge(threat?: Signature) {
  return threat === 'rush' ? GAUGE_FULL / 2 : 0;
}

const props = {
  supermarket: 'trolley', convenience: 'rack', pharmacy: 'rack',
  hospital: 'bed', clinic: 'chair', school: 'desk', community: 'chair',
  eatery: 'chair', foodcourt: 'chair', mrt: 'gate', industrial: 'debris',
  hardware: 'rack', housing: 'door', residential: 'door', park: 'hedge',
} as const satisfies Partial<Record<PoiCategory, string>>;

export function openingAction(c: CombatState, category?: PoiCategory) {
  const ctx = c.context;
  if (!openingThreat(c) || ctx.roadAmbush || ctx.wilds || ctx.tunnel) return;
  if (ctx.hdbUnit || ctx.hdbStairs) return 'door';
  if (category && Object.hasOwn(props, category)) return props[category as keyof typeof props];
}

/** A guard keeps the original attack profile, including its usual chance to hit. */
export function openingAttack(enemy: Enemy, threat?: Signature): Enemy {
  if (threat === 'smash') return { ...enemy, damage: enemy.damage + 3 };
  if (threat === 'aim') return { ...enemy, attack: enemy.attack + 2 };
  return enemy;
}
