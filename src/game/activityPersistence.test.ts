import { beforeEach, describe, expect, it } from 'vitest';
import { loadRun } from './storage';
import { writeSavedRun } from './persistRun';
import { exploreActivity, freshActivity, type ActivityState } from './activity';

const store = new Map<string, string>();
const key = 'singvive.run.v7';
const position = { lat: 1.3, lng: 103.85 };

beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, value: string) => void store.set(k, value),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(), key: () => null, length: 0,
  } as Storage;
});

function write(overrides: Record<string, unknown>): void {
  store.set(key, JSON.stringify({
    character: { name: 'Activity survivor', traitIds: [],
      attributes: { strength: 5, dexterity: 5, endurance: 5, perception: 5, wits: 5 } },
    seed: 'activity-persistence', day: 12, hour: 9,
    spawn: { ...position, name: 'Home' }, currentPos: position, currentPositionId: null,
    exploredArea: [], items: [], locations: {}, equipment: {}, log: [],
    meters: { hunger: 90, thirst: 90, energy: 80, infection: 0 },
    ...overrides,
  }));
}

function explorationState(wantEvent: boolean): ActivityState {
  for (let n = 0; n < 100; n++) {
    const activity = exploreActivity(freshActivity(), {
      site: { ...position, id: 'a', category: 'supermarket', discovered: true }, locations: {},
      seed: `persisted-${n}`, action: 'arrive', now: 273, night: false, traitMod: 0, weather: 'clear',
    });
    if (Boolean(activity.events[0]) === wantEvent) return activity;
  }
  throw new Error('No matching deterministic exploration outcome');
}

describe('activity persistence through v7 loadRun', () => {
  it('keeps expired and completed incident cards when live activity has disappeared', () => {
    const activity = explorationState(true);
    const event = activity.events[0]!;
    const history = [
      { id: 2, text: 'Resolved', tone: 'info', day: 12, hour: 9,
        activityEvent: { ...event, id: 'earlier', resolved: true, resolution: 'responded', outcome: 'The sound stops.' } },
      { id: 1, text: 'Observed', tone: 'info', day: 12, hour: 9, activityEvent: event },
    ];
    write({ activity, hour: 16, log: history });
    const loaded = loadRun()!;
    expect(loaded.activity?.events).toEqual([]);
    expect(loaded.log).toEqual(history);
    expect(writeSavedRun(loaded)).toBe('ok');
    expect(loadRun()!.log).toEqual(history);
  });

  it('resumes an old max-horde save as quiet without losing the survivor or advancing the clock', () => {
    write({ hordeLevel: 100, groundZeroId: 'old-ground-zero' });
    const run = loadRun()!;
    expect(run).not.toBeNull();
    expect(run.hordeLevel).toBe(42);
    expect(run.groundZeroId).toBeNull();
    expect(run.activity).toEqual(freshActivity());
    expect(run.day).toBe(12);
    expect(run.hour).toBe(9);
    expect(run.character.name).toBe('Activity survivor');
  });

  it('round-trips live incidents and recent sites in the same schema slot', () => {
    const activity = explorationState(true);
    write({ activity, hordeLevel: 100 });
    const first = loadRun()!;
    expect(first.activity).toEqual(activity);
    expect(writeSavedRun(first)).toBe('ok');
    expect(store.has(key)).toBe(true);
    const again = loadRun()!;
    expect(again.activity).toEqual(activity);
    expect(again.activity?.events[0]?.resolved).toBe(false);
    expect(again.activity?.sequence).toEqual(activity.sequence);
  });

  it('keeps local heat across saves and retires old radius effects', () => {
    const heat = [{ locationId: 'a', until: 275 }];
    write({ activity: { heat, zones: [{ id: 'old' }] } });
    expect(loadRun()!.activity).toEqual({ ...freshActivity(), heat });
    write({ activity: { heat }, hour: 13 });
    expect(loadRun()!.activity?.heat).toEqual([]);
  });

  it('remembers failed attempts', () => {
    const activity = explorationState(false);
    write({ activity });
    expect(loadRun()!.activity).toEqual(activity);
  });

  it('repairs malformed activity data without discarding the rest of the run', () => {
    write({ activity: {
      sequence: 1e30,
      sources: [{ id: 'bad', ...position, intensity: 12, radiusMeters: 1e10,
        kind: 'player', createdAt: 272, expiresAt: 1e10 }],
      eventClock: { lastAt: 1e30, distanceM: -1, day: -2, count: 100, lastKind: 'unknown' },
      event: { id: 'bad', ...position, kind: 'player', resolved: 'no', createdAt: 0, expiresAt: 1e30 },
    } });
    const loaded = loadRun()!;
    expect(loaded).not.toBeNull();
    expect(loaded.activity).toEqual(freshActivity());
    expect(loaded.character.name).toBe('Activity survivor');
    expect(loaded.day).toBe(12);
  });
});
