import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGame } from './store';
import { cancelPersist } from './persistRun';
import type { ItemInstance, LocationState } from './types';
import { Rng } from './rng';
import { buildStreetScene } from './streetScenes';
import type { GameEvent } from './events';

const position = { lat: 1.3, lng: 103.85 };
const site = { id: 'shelter', name: 'Shelter', ...position, category: 'convenience', size: 'small',
  baseDanger: 1, currentDanger: 1, discovered: true, remainingSearches: 4,
  exhausted: false, factionId: null, distanceFromSpawn: 0 } as LocationState;
const far = { ...site, id: 'far', name: 'Far', lat: position.lat + 0.02 } as LocationState;

beforeEach(() => {
  vi.useFakeTimers();
  useGame.setState(useGame.getInitialState(), true);
  useGame.getState().commitCharacter({ name: 'Noise tester', traitIds: [],
    attributes: { strength: 5, dexterity: 5, endurance: 5, perception: 5, wits: 5 } });
  useGame.setState({ phase: 'game', seed: 'noise-integration', spawn: { ...position, name: 'Test' },
    currentPos: position, currentPositionId: site.id, hour: 9,
    locations: { [site.id]: { ...site }, far: { ...far } },
    meters: { hunger: 100, thirst: 100, energy: 60, infection: 0 } });
});

afterEach(() => { cancelPersist(); vi.useRealTimers(); });

const risk = (id = site.id) => useGame.getState().peekSearchRisk(id)!;
const heat = () => useGame.getState().activity.heat;

function pend(event: GameEvent) {
  useGame.setState({ pendingEvent: { locationId: site.id, event }, _eventRng: new Rng('pend') });
}

describe('disturbances in play', () => {
  it('keeps heat local and separate from search ambush odds', () => {
    const quiet = risk();
    useGame.getState().disturb('gunshot');
    expect(heat()).toEqual([{ locationId: site.id, until: 11 }]);
    expect(risk()).toBe(quiet);
  });

  it('requires presence and consumes the optional scene exactly once', () => {
    const s = useGame.getState();
    const incident = { id: 'activity-1', locationId: site.id, kind: 'gunfire' as const,
      ...position, createdAt: 9, expiresAt: 11, resolved: false };
    useGame.setState({ currentPositionId: 'far', activity: { ...s.activity, events: [incident] } });
    s.investigateActivity(incident.id);
    expect(useGame.getState().pendingEvent).toBeNull();
    useGame.setState({ currentPositionId: site.id });
    s.investigateActivity(incident.id);
    expect(useGame.getState().pendingEvent?.event.kind).toBe('street_gunfire');
    expect(useGame.getState().activity.events).toEqual([]);
    s.resolveEvent('avoid');
    s.investigateActivity(incident.id);
    expect(useGame.getState().pendingEvent).toBeNull();
  });

  it('rolls once after a street fight without granting a search', () => {
    pend({ kind: 'street_gunfire', factionId: null, title: 't', tell: '', text: '', choices: [
      { id: 'fight', label: 'Fight', kind: 'leave', onSuccess: [{ t: 'fight', foe: 'raider' }] },
    ] });
    const s = useGame.getState();
    s.resolveEvent('fight');
    const combat = useGame.getState().combat!;
    expect(combat.context.streetIncident).toBe(true);
    useGame.setState({ combat: { ...combat, over: true, outcome: 'win' } });
    s.combatContinue();
    s.combatContinue();
    expect(useGame.getState().activity.sequence).toBe(1);
    expect(useGame.getState().pendingSearch).toBeNull();
    expect(useGame.getState().locations[site.id].remainingSearches).toBe(4);
  });

  it('a loud doorway choice raises heat and still gets you in', () => {
    pend({ kind: 'locked_door', factionId: null, title: 't', tell: '', text: '', choices: [
      { id: 'smash', label: 'Smash', kind: 'leave', onSuccess: [
        { t: 'disturb', kind: 'loud' }, { t: 'mark', mark: { door: true } }, { t: 'deny', line: 'in' }] },
    ] });
    useGame.getState().resolveEvent('smash');
    expect(heat()[0].locationId).toBe(site.id);
    expect(useGame.getState().locations[site.id].doorForced).toBe(true);
    expect(useGame.getState().pendingEvent).toBeNull();
  });

  it('a warning shot spends a round and raises heat', () => {
    const gun = { uid: 'g', defId: 'pistol', stack: 1, container: 'equipment', x: 0, y: 0, rotated: false,
      loadedRounds: 3, condition: 100 } as unknown as ItemInstance;
    useGame.setState({ equipment: { ...useGame.getState().equipment, firearm: gun } });
    pend({ kind: 'armed_raider', factionId: null, title: 't', tell: '', text: '', choices: [
      { id: 'warn', label: 'Warn', kind: 'leave', needs: 'loadedGun',
        onSuccess: [{ t: 'fireShot' }, { t: 'deny', line: 'they run' }] },
    ] });
    useGame.getState().resolveEvent('warn');
    expect(useGame.getState().equipment.firearm?.loadedRounds).toBe(2);
    expect(heat()[0].until).toBeGreaterThanOrEqual(11);
  });

  it('leaves the encounter pending when a warning shot cannot be fired', () => {
    const gun: ItemInstance = { uid: 'gun', defId: 'pistol', container: 'equipment', stack: 1,
      x: 0, y: 0, rotated: false, loadedRounds: 0 };
    useGame.setState({ equipment: { ...useGame.getState().equipment, firearm: gun } });
    pend({ kind: 'rival_scavenger', factionId: null, title: '', tell: '', text: '', choices: [
      { id: 'warn', label: 'Warn', kind: 'leave', needs: 'loadedGun',
        onSuccess: [{ t: 'fireShot' }, { t: 'gain', defId: 'bandage' }, { t: 'access' }] },
    ] });
    const before = useGame.getState();
    before.resolveEvent('warn');
    expect(useGame.getState() === before).toBe(true);
  });

  it('keeps an unaffordable offer open, then spends one preferred carried item', () => {
    const food: ItemInstance = { uid: 'food', defId: 'canned_food', container: site.id, stack: 2,
      x: 0, y: 0, rotated: false };
    useGame.setState({ items: [food] });
    pend({ kind: 'nomad_trader', factionId: null, title: '', tell: '', text: '', choices: [
      { id: 'trade', label: 'Trade', kind: 'pay', itemIds: ['canned_food', 'bandage'],
        onSuccess: [{ t: 'deny', line: 'Deal.' }] },
    ] });
    const before = useGame.getState();
    before.resolveEvent('trade');
    expect(useGame.getState() === before).toBe(true);

    const bandage = { ...food, uid: 'bandage', defId: 'bandage', container: 'backpack' };
    const carriedFood = { ...food, uid: 'carried-food', container: 'loose' };
    useGame.setState({ items: [food, bandage, carriedFood] });
    useGame.getState().resolveEvent('trade');
    expect(useGame.getState().pendingEvent).toBeNull();
    expect(useGame.getState().items).toEqual([food, bandage, { ...carriedFood, stack: 1 }]);
  });

  it('using the car alarm as cover buys one search that halves ambush odds', () => {
    const quiet = risk();
    useGame.getState().disturb('car_alarm');
    const loud = risk();
    const s = useGame.getState();
    const event = buildStreetScene('car_alarm', new Rng('scene'), s.locations[site.id], {
      day: s.day, time: 'day', weather: 'clear', standing: s.factionStanding,
    }, site.id);
    expect(event.kind).toBe('street_car_alarm');
    pend(event);
    useGame.getState().resolveEvent('cover');
    expect(risk()).toBe(quiet / 2);
    // Leaving it ringing past the hour of cover brings the danger back.
    useGame.setState({ hour: 10.5 });
    expect(risk()).toBe(loud);
  });

  it('street scenes end on the pavement, never in a search', () => {
    const s = useGame.getState();
    for (const kind of ['car_alarm', 'gunfire', 'shutter', 'scavengers'] as const) {
      const event = buildStreetScene(kind, new Rng(kind), s.locations[site.id], {
        day: 1, time: 'day', weather: 'clear', standing: s.factionStanding,
      }, kind === 'scavengers' ? null : 'zone');
      for (const choice of event.choices) {
        for (const effects of [choice.onSuccess, choice.onFailure ?? []]) {
          expect(effects.some((e) => e.t === 'access')).toBe(false);
        }
      }
      expect(event.title).not.toMatch(/^event\./);
    }
  });
});
