import { haversine } from './overpass';
import { Rng } from './rng';
import type { LocationState, WeatherKind } from './types';

export const BASE_ACTIVITY_PRESSURE = 0.42;
export const HEAT_MULT = [1, 1.5, 2, 3] as const;
const kinds = ['car_alarm', 'gunfire', 'shutter', 'scavengers'] as const;
export type ActivityEventKind = typeof kinds[number];
export interface ActivityEvent {
  id: string;
  kind: ActivityEventKind;
  lat: number;
  lng: number;
  createdAt: number;
  expiresAt: number;
  resolved: boolean;
}

interface Heat { locationId: string; until: number }
export interface ActivityState {
  sequence: number;
  lastKind: ActivityEventKind | null;
  lastAt: number | null;
  events: (ActivityEvent & { locationId: string })[];
  heat: Heat[];
  recent: string[];
  cover?: Heat;
}

export function freshActivity(): ActivityState {
  return { sequence: 0, lastAt: null, lastKind: null, events: [], heat: [], recent: [] };
}

export function heatAt(state: ActivityState, id: string, now: number) {
  const entry = state.heat.find(h => h.locationId === id);
  return entry ? Math.max(0, Math.min(3, Math.ceil(entry.until - now))) : 0;
}

export function raiseHeat(state: ActivityState, locationId: string, now: number, amount = 1): ActivityState {
  const until = now + Math.min(3, heatAt(state, locationId, now) + amount);
  const heat = state.heat.filter(h => h.locationId !== locationId && h.until > now);
  return { ...state, heat: [...heat, { locationId, until }].slice(-24) };
}

export function pruneActivity(state: ActivityState, now: number): ActivityState {
  const heat = state.heat.filter(h => h.until > now);
  const events = state.events.filter(e => e.expiresAt > now);
  const cover = state.cover && state.cover.until > now ? state.cover : undefined;
  if (heat.length === state.heat.length && events.length === state.events.length && cover === state.cover) return state;
  return { ...state, heat, events, cover };
}

const chances = { arrive: .05, search: .05, clear: .1, rest: .1, sleep: .2, fight: .12, shot: .15 };
export type MajorAction = keyof typeof chances;
type Site = Pick<LocationState, 'id' | 'lat' | 'lng' | 'category' | 'discovered'>;
interface Action {
  action: MajorAction;
  seed: string;
  now: number;
  weather: WeatherKind;
  night: boolean;
  traitMod: number;
  site: Site;
  locations: Record<string, Site>;
}

/** Roll once per committed action. Only previously visited sites can host a detour. */
export function exploreActivity(state: ActivityState, input: Action): ActivityState {
  const { site, now, action } = input;
  let live = pruneActivity(state, now);
  if (action === 'arrive') {
    if (live.recent[0] === site.id) return live;
    live = { ...live, recent: [site.id, ...live.recent.filter(id => id !== site.id)].slice(0, 24) };
  }
  if (live.events.length >= 3 || (live.lastAt !== null && now - live.lastAt < .5)) return live;
  const sequence = live.sequence + 1;
  const attempted = { ...live, sequence };
  const rng = new Rng(input.seed).fork(`incident:${sequence}:${action}:${site.id}`);
  const wet = input.weather === 'rain' || input.weather === 'thunderstorm';
  const base = chances[action];
  const hostile = base * .4 * HEAT_MULT[heatAt(live, site.id, now)]
    * (input.night ? 1.3 : 1) * (wet ? .7 : 1) * Math.max(.25, 1 + input.traitMod);
  const roll = rng.next();
  if (roll >= hostile + base * .6) return attempted;

  const occupied = (id: string) => live.events.some(e => e.locationId === id);
  const nearby = live.recent.map(id => input.locations[id]).filter(loc => {
    if (!loc?.discovered || loc.id === site.id || occupied(loc.id)) return false;
    const d = haversine(site.lat, site.lng, loc.lat, loc.lng);
    return d >= 100 && d <= 500;
  });
  const target = nearby.length && (occupied(site.id) || rng.chance(.55)) ? rng.pick(nearby) : site;
  if (occupied(target.id)) return attempted;
  const pool: ActivityEventKind[] = roll < hostile ? ['gunfire', 'car_alarm']
    : ['shutter', 'scavengers'];
  const options = pool.filter(k => k !== live.lastKind
    && (input.weather !== 'thunderstorm' || (k !== 'scavengers' && k !== 'gunfire'))
    && (k !== 'shutter' || ['supermarket','convenience','pharmacy','hardware','eatery','foodcourt','industrial'].includes(target.category)));
  if (!options.length) return attempted;
  const kind = rng.pick(options);
  const event = { id: `activity-${sequence}`, kind, locationId: target.id, lat: target.lat, lng: target.lng,
    createdAt: now, expiresAt: now + 2, resolved: false };
  const next = { ...attempted, events: [...live.events, event], lastAt: now, lastKind: kind };
  return kind === 'scavengers' ? next : raiseHeat(next, target.id, now);
}

const validId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 256;
const validKind = (v: unknown): v is ActivityEventKind => kinds.some(k => k === v);

/** Old v7 radius effects retire on load. Keep the seeded ordinal and valid site data. */
export function normalizeActivity(value: unknown, now: number): ActivityState {
  const state = freshActivity();
  if (!value || typeof value !== 'object' || !Number.isFinite(now)) return state;
  const v = value as Partial<ActivityState>;
  if (typeof v.sequence === 'number' && Number.isSafeInteger(v.sequence) && v.sequence >= 0 && v.sequence < 1e10)
    state.sequence = v.sequence;
  if (validKind(v.lastKind)) state.lastKind = v.lastKind;
  if (typeof v.lastAt === 'number' && v.lastAt >= 0 && v.lastAt <= now) state.lastAt = v.lastAt;
  if (Array.isArray(v.recent)) state.recent = [...new Set(v.recent.slice(0, 24).filter(validId))];
  const validHeat = (h: Heat | undefined): h is Heat => !!h && validId(h.locationId)
    && Number.isFinite(h.until) && h.until > now && h.until <= now + 3;
  if (validHeat(v.cover)) state.cover = { locationId: v.cover.locationId, until: v.cover.until };
  if (Array.isArray(v.heat)) for (const h of v.heat.slice(0, 24)) {
    if (validHeat(h) && !state.heat.some(x => x.locationId === h.locationId))
      state.heat.push({ locationId: h.locationId, until: h.until });
  }
  if (Array.isArray(v.events)) for (const e of v.events.slice(0, 3)) {
    if (!e || !validId(e.locationId) || !validId(e.id) || !validKind(e.kind) || e.resolved !== false
      || !Number.isFinite(e.lat) || Math.abs(e.lat) > 90 || !Number.isFinite(e.lng) || Math.abs(e.lng) > 180
      || !Number.isFinite(e.createdAt) || !Number.isFinite(e.expiresAt) || e.createdAt < 0
      || e.createdAt > now || e.expiresAt <= now || e.expiresAt > e.createdAt + 2
      || state.events.some(x => x.id === e.id || x.locationId === e.locationId)) continue;
    state.events.push({ id: e.id, locationId: e.locationId, kind: e.kind, lat: e.lat, lng: e.lng,
      createdAt: e.createdAt, expiresAt: e.expiresAt, resolved: false });
  }
  return state;
}
