import { describe, expect, it } from 'vitest';
import { choiceNoise } from './choiceNoise';
import type { EventChoice } from './events';

describe('choice noise tags', () => {
  const base = { id: 'c', label: 'c' } as const;
  it('marks loud choices, risky checks and quieting choices', () => {
    const loud: EventChoice = { ...base, kind: 'leave', onSuccess: [{ t: 'disturb', kind: 'loud' }, { t: 'access' }] };
    const risky: EventChoice = { ...base, kind: 'check', attr: 'strength', dc: 10, onSuccess: [{ t: 'access' }],
      onFailure: [{ t: 'disturb', kind: 'botched' }, { t: 'zombies', line: 'x' }] };
    const quiet: EventChoice = { ...base, kind: 'check', attr: 'dexterity', dc: 10,
      onSuccess: [{ t: 'quiet', zoneId: 'z' }, { t: 'deny', line: 'x' }] };
    const shot: EventChoice = { ...base, kind: 'leave', needs: 'loadedGun', onSuccess: [{ t: 'fireShot' }, { t: 'access' }] };
    const calm: EventChoice = { ...base, kind: 'leave', onSuccess: [{ t: 'access' }] };
    expect(choiceNoise(loud)).toEqual({ tag: 'loud', kind: 'loud' });
    expect(choiceNoise(risky)).toEqual({ tag: 'riskLoud', kind: 'botched' });
    expect(choiceNoise(quiet)).toEqual({ tag: 'quiet' });
    expect(choiceNoise(shot, 'shotgun')).toEqual({ tag: 'loud', kind: 'shotgun' });
    expect(choiceNoise(calm)).toBeNull();
  });
});
