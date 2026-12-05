import type { LocationState, PoiCategory, WeatherKind } from './types';
import { haversine } from './overpass';
import { Rng } from './rng';

export interface ExplorationLead {
  id: string; sourceId: string; targetId: string;
  source: 'search' | 'noticeboard' | 'locality'; createdDay: number; completedDay?: number;
  tracked?: true;
  facility?: 'water' | 'shelter' | 'stove';
}

/** Places a board or map just named, for the guided reveal tour. UI only. */
export interface RevealTourCue { id: number; sourceId: string; ids: string[] }

type Position = { lat: number; lng: number };
type Facility = NonNullable<ExplorationLead['facility']>;
const EXTERIOR_CATEGORIES = new Set<PoiCategory>([
  'supermarket', 'fuel', 'police', 'hospital', 'residential', 'housing',
  'community', 'park', 'foodcourt', 'mrt', 'school', 'landmark',
  'clinic', 'pharmacy', 'convenience', 'hardware', 'eatery',
]);
const PUBLIC_CATEGORIES = new Set<PoiCategory>([
  'hospital', 'clinic', 'pharmacy', 'supermarket', 'police', 'community', 'park', 'foodcourt', 'mrt', 'school', 'landmark',
]);
const SURVIVAL_CATEGORIES = new Set<PoiCategory>([
  'clinic', 'pharmacy', 'supermarket', 'convenience', 'foodcourt', 'hardware', 'community', 'hospital',
]);

/** Sight is the existing daylight/night-sight multiplier, not a distance. */
export function recognitionRadius(awareness: number, sight: number, weather: WeatherKind): number {
  const base = Math.max(20, Math.min(60, 20 + (Number.isFinite(awareness) ? awareness : 5) * 3));
  const light = Number.isFinite(sight) ? Math.max(0, Math.min(1, sight)) : 0;
  const visibility = weather === 'thunderstorm' ? 0.5 : weather === 'haze' ? 0.6 : weather === 'rain' ? 0.75 : 1;
  return base * light * visibility;
}

function inside(point: Position, ring: [number, number][]): boolean {
  let contained = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ay, ax] = ring[i], [by, bx] = ring[j];
    if ((ay > point.lat) !== (by > point.lat)
      && point.lng < (bx - ax) * (point.lat - ay) / (by - ay) + ax) contained = !contained;
  }
  return contained;
}

function crosses(a: Position, b: Position, c: [number, number], d: [number, number]): boolean {
  const orient = (p: Position, q: Position, r: Position) =>
    (q.lng - p.lng) * (r.lat - p.lat) - (q.lat - p.lat) * (r.lng - p.lng);
  const p = { lat: c[0], lng: c[1] }, q = { lat: d[0], lng: d[1] };
  if (Math.max(a.lat, b.lat) < Math.min(p.lat, q.lat) || Math.min(a.lat, b.lat) > Math.max(p.lat, q.lat)
    || Math.max(a.lng, b.lng) < Math.min(p.lng, q.lng) || Math.min(a.lng, b.lng) > Math.max(p.lng, q.lng)) return false;
  return orient(a, b, p) * orient(a, b, q) <= 0 && orient(p, q, a) * orient(p, q, b) <= 0;
}

/** Distance to the visible frontage, using a local projection for metre-scale geometry. */
function recognitionPoint(origin: Position, loc: LocationState): Position {
  const ring = loc.outline;
  if (!ring || ring.length < 3 || inside(origin, ring)) return loc;
  const lngScale = Math.cos(origin.lat * Math.PI / 180);
  let nearest: Position = loc;
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ay, ax] = ring[i], [by, bx] = ring[(i + 1) % ring.length];
    const x = (ax - origin.lng) * lngScale, y = ay - origin.lat;
    const dx = (bx - ax) * lngScale, dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq ? Math.max(0, Math.min(1, -(x * dx + y * dy) / lengthSq)) : 0;
    const distanceSq = (x + t * dx) ** 2 + (y + t * dy) ** 2;
    if (distanceSq < best) {
      best = distanceSq;
      nearest = { lat: ay + t * (by - ay), lng: ax + t * (bx - ax) };
    }
  }
  return nearest;
}

/** Conservative occlusion using available POI footprints, not a full GIS sightline. */
export function recognizeNearby(locations: Record<string, LocationState>, origin: Position, radiusM: number): Record<string, LocationState> {
  if (!(radiusM > 0)) return locations;
  const all = Object.values(locations);
  const candidates = all.filter(loc => !loc.identified && !loc.discovered && EXTERIOR_CATEGORIES.has(loc.category)
    // A large footprint must never reveal a pin hundreds of metres away.
    && haversine(origin.lat, origin.lng, loc.lat, loc.lng) <= 60);
  if (candidates.length === 0) return locations;
  const footprints = all.filter(loc => loc.outline && loc.outline.length >= 3);
  let next = locations;
  for (const loc of candidates) {
    const target = recognitionPoint(origin, loc);
    if (haversine(origin.lat, origin.lng, target.lat, target.lng) > radiusM) continue;
    const blocked = footprints.some(building => {
      if (building.id === loc.id) return false;
      const ring = building.outline!;
      // Shared footprints must not hide neighbours from a player already inside.
      if (inside(origin, ring)) return false;
      // From outside, embedded shops still require entering the building.
      if (inside(loc, ring)) return true;
      return ring.some((point, i) => crosses(origin, target, point, ring[(i + 1) % ring.length]));
    });
    if (blocked) continue;
    if (next === locations) next = { ...locations };
    next[loc.id] = { ...loc, identified: true };
  }
  return next;
}

export function findExplorationLeads(
  seed: string, locations: Record<string, LocationState>, sourceId: string,
  source: ExplorationLead['source'], day: number, existing: ExplorationLead[], excludeId?: string,
): ExplorationLead[] {
  const origin = locations[sourceId];
  if (!origin || !validDay(day)) return [];
  if (source === 'search' ? origin.searchClueChecked : origin.localMapRead) return [];
  if (source === 'locality' && !origin.isMrtStation && origin.category !== 'mrt') return [];
  if (source === 'noticeboard' && origin.category !== 'community' && origin.category !== 'residential') return [];
  if (existing.some(lead => lead.sourceId === sourceId && lead.source === source)) return [];
  const slots = 6 - existing.filter(lead => lead.completedDay === undefined).length;
  if (slots <= 0) return [];
  const rng = new Rng(seed).fork(`exploration:${sourceId}:${source}`);
  if (source === 'search' && !rng.chance(0.35)) return [];
  const used = new Set(existing.map(lead => lead.targetId));
  const radius = source === 'locality' ? 400 : 800;
  const candidates = Object.values(locations).filter(loc => loc.id !== sourceId && loc.id !== excludeId
    && !loc.visited && !loc.discovered && !used.has(loc.id) && loc.category !== 'waypoint'
    && (source !== 'locality' || PUBLIC_CATEGORIES.has(loc.category))
    && haversine(origin.lat, origin.lng, loc.lat, loc.lng) <= radius)
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const ranked = rng.shuffle(candidates).map(loc => ({
    loc, facility: source === 'locality' ? null : localFacilityFor(seed, loc),
  })).filter(candidate => source === 'locality' || candidate.facility || SURVIVAL_CATEGORIES.has(candidate.loc.category));
  // Stable sort retains the seeded shuffle within each useful-destination tier.
  ranked.sort((a, b) => Number(Boolean(b.facility)) - Number(Boolean(a.facility))
    || Number(SURVIVAL_CATEGORIES.has(b.loc.category)) - Number(SURVIVAL_CATEGORIES.has(a.loc.category)));
  return ranked.slice(0, Math.min(slots, source === 'locality' ? 3 : 1)).map(({ loc, facility }) => {
    return {
      id: `explore:${source}:${sourceId}:${loc.id}`, sourceId, targetId: loc.id, source, createdDay: day,
      ...(facility ? { facility } : {}),
    };
  });
}

/** How many places one residents' noticeboard names (inclusive). */
export const NOTICEBOARD_MIN = 5;
export const NOTICEBOARD_MAX = 12;
/** Search farther if the local pool is too small or contains only homes. */
const NOTICEBOARD_RADII_M = [800, 1200, 1600] as const;
/** Of the places named, this many (the most useful) also become logbook leads. */
const NOTICEBOARD_LEADS = 1;

export interface NoticeboardReading {
  /** Every place the board names, in the order a tour should visit them. */
  revealIds: string[];
  /** The subset that also becomes a lead (bounded by the six-active cap). */
  leads: ExplorationLead[];
}

function noticeboardCategory(category: PoiCategory): PoiCategory {
  return category === 'residential' ? 'housing' : category;
}

/**
 * A residents' board names 5–12 nearby places at once: identity only, never
 * danger, stock or ownership. The count and picks are fixed per seed and
 * board, so a reload or another day cannot reroll them. Each category gets
 * one pick per round, with useful places and nearer sites preferred within
 * each round. The best useful pick can also become a logbook lead.
 */
export function readNoticeboard(
  seed: string, locations: Record<string, LocationState>, sourceId: string,
  day: number, existing: ExplorationLead[], excludeId?: string,
): NoticeboardReading {
  const none: NoticeboardReading = { revealIds: [], leads: [] };
  const origin = locations[sourceId];
  if (!origin || !validDay(day) || origin.localMapRead) return none;
  if (origin.category !== 'community' && origin.category !== 'residential') return none;
  if (existing.some(lead => lead.sourceId === sourceId && lead.source === 'noticeboard')) return none;
  const rng = new Rng(seed).fork(`exploration:${sourceId}:noticeboard`);
  const want = rng.int(NOTICEBOARD_MIN, NOTICEBOARD_MAX);
  const used = new Set(existing.map(lead => lead.targetId));
  const all = Object.values(locations)
    .filter(loc => loc.id !== sourceId && loc.id !== excludeId && !loc.visited && !loc.discovered
      && !loc.identified && !used.has(loc.id) && loc.category !== 'waypoint')
    .map(loc => ({ loc, d: haversine(origin.lat, origin.lng, loc.lat, loc.lng) }))
    .sort((a, b) => a.loc.id < b.loc.id ? -1 : a.loc.id > b.loc.id ? 1 : 0);
  let pool: typeof all = [];
  for (const radius of NOTICEBOARD_RADII_M) {
    pool = all.filter(c => c.d <= radius);
    if (pool.length >= want && pool.some(c => noticeboardCategory(c.loc.category) !== 'housing')) break;
  }
  const ranked = rng.shuffle(pool).map(c => ({ ...c, facility: localFacilityFor(seed, c.loc) }));
  const tier = (c: typeof ranked[number]) => (c.facility ? 2 : 0) + (SURVIVAL_CATEGORIES.has(c.loc.category) ? 1 : 0);
  // Stable sort keeps the seeded shuffle within each tier and distance band.
  ranked.sort((a, b) => tier(b) - tier(a) || Math.floor(a.d / 400) - Math.floor(b.d / 400));
  // Number each category's candidates in priority order. Stable sorting puts
  // every first choice before any second choice, and so on until slots fill.
  const categoryCounts = new Map<PoiCategory, number>();
  const picked = ranked.map(candidate => {
    const category = noticeboardCategory(candidate.loc.category);
    const round = categoryCounts.get(category) ?? 0;
    categoryCounts.set(category, round + 1);
    return { ...candidate, round };
  }).sort((a, b) => a.round - b.round).slice(0, want);
  if (!picked.length) return none;
  const slots = Math.max(0, 6 - existing.filter(lead => lead.completedDay === undefined).length);
  const leads = picked
    .filter(c => c.facility || SURVIVAL_CATEGORIES.has(c.loc.category))
    .slice(0, Math.min(slots, NOTICEBOARD_LEADS))
    .map(({ loc, facility }): ExplorationLead => ({
      id: `explore:noticeboard:${sourceId}:${loc.id}`, sourceId, targetId: loc.id, source: 'noticeboard', createdDay: day,
      ...(facility ? { facility } : {}),
    }));
  return { revealIds: tourOrder(origin, picked.map(c => c.loc)), leads };
}

/** Nearest-neighbour walk from the origin, so a camera tour never zigzags. */
export function tourOrder(origin: Position, sites: LocationState[]): string[] {
  const left = [...sites];
  const order: string[] = [];
  let at: Position = origin;
  while (left.length) {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < left.length; i++) {
      const d = haversine(at.lat, at.lng, left[i].lat, left[i].lng);
      if (d < bestD) { bestD = d; best = i; }
    }
    const [next] = left.splice(best, 1);
    order.push(next.id);
    at = next;
  }
  return order;
}

export function completeExplorationLeads(leads: ExplorationLead[], targetId: string, day: number): ExplorationLead[] {
  if (!validDay(day) || !leads.some(lead => lead.targetId === targetId && lead.completedDay === undefined)) return leads;
  return leads.map(lead => lead.targetId === targetId && lead.completedDay === undefined
    ? { ...lead, tracked: undefined, completedDay: Math.max(day, lead.createdDay) } : lead);
}

function validDay(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;
}

/** Old saves have no leads; malformed entries are discarded without revealing or completing sites. */
export function normalizeExplorationLeads(value: unknown, locations: Record<string, LocationState>): ExplorationLead[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>(), targets = new Set<string>();
  const active: ExplorationLead[] = [], completed: ExplorationLead[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    if (typeof row.id !== 'string' || !row.id || row.id.length > 500 || ids.has(row.id)
      || typeof row.sourceId !== 'string' || !Object.hasOwn(locations, row.sourceId)
      || typeof row.targetId !== 'string' || !Object.hasOwn(locations, row.targetId)
      || row.sourceId === row.targetId || targets.has(row.targetId)
      || (row.source !== 'search' && row.source !== 'noticeboard' && row.source !== 'locality')
      || !validDay(row.createdDay)
      || (row.completedDay !== undefined && (!validDay(row.completedDay) || row.completedDay < row.createdDay))
      || (row.facility !== undefined && row.facility !== 'water' && row.facility !== 'stove' && row.facility !== 'shelter')) continue;
    const lead: ExplorationLead = {
      id: row.id, sourceId: row.sourceId, targetId: row.targetId, source: row.source, createdDay: row.createdDay,
      ...(row.completedDay === undefined ? {} : { completedDay: row.completedDay as number }),
      ...(row.tracked === true && row.completedDay === undefined && !active.some(l => l.tracked) ? { tracked: true as const } : {}),
      ...(row.facility === undefined ? {} : { facility: row.facility as Facility }),
    };
    ids.add(lead.id);
    targets.add(lead.targetId);
    if (lead.completedDay !== undefined) completed.push(lead);
    else if (active.length < 6) active.push(lead);
  }
  return [...active, ...completed.sort((a, b) => b.completedDay! - a.completedDay!).slice(0, 24 - active.length)];
}

export function localFacilityFor(seed: string, loc: LocationState): Facility | null {
  if (loc.factionId || loc.isFactionOutpost) return null;
  const choices: Facility[] = [];
  if (['community', 'school', 'park', 'mrt', 'hospital'].includes(loc.category)) choices.push('water');
  if (['community', 'school', 'park', 'mrt', 'residential', 'housing'].includes(loc.category)) choices.push('shelter');
  if (['community', 'foodcourt', 'eatery'].includes(loc.category)) choices.push('stove');
  if (!choices.length) return null;
  const rng = new Rng(seed).fork(`local-facility:${loc.id}`);
  return rng.chance(0.3) ? rng.pick(choices) : null;
}

/** Arrival marks the check even when empty: ownership changes and return trips cannot reroll it. */
export function discoverLocalFacility(seed: string, loc: LocationState): LocationState {
  if (loc.localFacilityChecked) return loc;
  const next = { ...loc, localFacilityChecked: true };
  const kind = localFacilityFor(seed, loc);
  if (kind === 'water' && !loc.facilities?.water) {
    next.facilities = { ...loc.facilities, water: { amount: 2, hotUntil: 0 } };
  } else if (kind === 'stove' && !loc.facilities?.stove) {
    next.facilities = { ...loc.facilities, stove: true };
  } else if (kind === 'shelter' && !loc.facilities?.rainShelter) {
    next.facilities = { ...loc.facilities, rainShelter: true };
  }
  return next;
}
