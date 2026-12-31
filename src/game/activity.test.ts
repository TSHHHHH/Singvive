import { describe, expect, it } from 'vitest';
import { exploreActivity, freshActivity, heatAt, normalizeActivity, pruneActivity, raiseHeat } from './activity';

const site = { id: 'shop', lat: 1.3, lng: 103.85, category: 'supermarket' as const, discovered: true };
const nearby = { ...site, id: 'near', lat: 1.302 };
const input = { site, action: 'sleep' as const, seed: 'test', locations: { near: nearby },
  now: 8, night: false, weather: 'clear' as const, traitMod: 0 };

describe('site heat and street incidents', () => {
  it('stacks to critical, refreshes, cools in game time and never spreads', () => {
    const hot = raiseHeat(raiseHeat(freshActivity(), site.id, 7, 2), site.id, 7.5, 2);
    expect([7.5, 8.5, 9.5, 10.5].map(now => heatAt(hot, site.id, now))).toEqual([3, 2, 1, 0]);
    expect(heatAt(hot, nearby.id, 8)).toBe(0);
    expect(pruneActivity(hot, 10.5).heat).toEqual([]);
  });

  it('replays after JSON reload and only starts the cooldown on a success', () => {
    let state = freshActivity();
    for (let n = 0; n < 100; n++) {
      const loaded = normalizeActivity(JSON.parse(JSON.stringify(state)), 8);
      const next = exploreActivity(state, input);
      expect(exploreActivity(loaded, input)).toEqual(next);
      expect(next.sequence).toBe(n + 1);
      state = next;
      if (state.events.length) break;
    }
    expect(state.events).toHaveLength(1);
    expect(exploreActivity(state, { ...input, now: 8.4 })).toEqual(state);
    expect(pruneActivity(state, 10).events).toEqual([]);
  });

  it('increases hostile rolls without spreading heat to other sites', () => {
    const cold = freshActivity();
    const hot = raiseHeat(cold, site.id, 8, 3);
    const count = (state: typeof cold) => Array.from({ length: 2000 }, (_, n) =>
      exploreActivity(state, { ...input, seed: String(n) }).events[0])
      .filter(e => e?.kind === 'car_alarm' || e?.kind === 'gunfire').length;
    expect(count(hot)).toBeGreaterThan(2.5 * count(cold));
    expect(count(raiseHeat(cold, nearby.id, 8, 3))).toBe(count(cold));
  });

  it('uses visited neighbours, prevents repeat kinds and ignores duplicate arrivals', () => {
    const first = exploreActivity(freshActivity(), { ...input, action: 'arrive' });
    expect(exploreActivity(first, { ...input, action: 'arrive' })).toEqual(first);
    let found = false;
    for (let n = 0; n < 200; n++) {
      const next = exploreActivity({ ...freshActivity(), recent: ['near'], lastKind: 'gunfire' },
        { ...input, seed: String(n) });
      expect(next.events[0]?.kind).not.toBe('gunfire');
      if (next.events[0]?.locationId === 'near') found = true;
    }
    expect(found).toBe(true);
  });

  it('caps simultaneous incidents at three and frees slots at expiry', () => {
    const events = ['a', 'b', 'c'].map((id, i) => ({
      id, locationId: id, lat: site.lat, lng: site.lng, kind: 'car_alarm' as const,
      createdAt: 7 + i / 4, expiresAt: 9 + i / 4, resolved: false,
    }));
    const full = { ...freshActivity(), events };
    expect(exploreActivity(full, input)).toBe(full);
    const next = exploreActivity(full, { ...input, now: 9 });
    expect(next.sequence).toBe(1);
    expect(next.events.some(e => e.id === 'a')).toBe(false);
  });

  it('rejects malformed or expired save entries and bounds memory', () => {
    const state = normalizeActivity({ events: [null, {}, { id: 'x' }], heat: [null, { locationId: 'a', until: 50 }],
      recent: Array(500).fill('a'), sequence: Infinity }, 8);
    expect(state).toEqual({ ...freshActivity(), recent: ['a'] });
  });
});
