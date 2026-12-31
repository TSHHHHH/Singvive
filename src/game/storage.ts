import type {
  BodyPart,
  BodyParts,
  Character,
  Equipment,
  GameLogEntry,
  HighScore,
  ItemInstance,
  LocationState,
  MapAnnotation,
  Meters,
  RunStats,
  SkillDayXp,
  SkillsState,
} from './types';
import type { ExploredCircle } from './fog';
import type { HdbDungeon } from './hdbDungeon';
import { migrateHdbDungeon } from './hdbDungeon';
import type { TunnelRun } from './tunnelRun';
import type { EventClock } from './types';
import type { FactionStanding } from './events';
import {
  applyFactionServices,
  migrateFactionId,
  migrateOutposts,
  migrateStanding,
  migrateTraderTaken,
  pickOutposts,
  type OutpostIds,
} from './factions';
import { coerceEquipment } from './inventory';
import { fullEquipment } from './equipmentSlots';
import { magazineSizeFor, normalizeAmmoDefId } from './firearms';
import { ITEMS, itemDefOrNull } from './loot';
import { migrateBodyParts, migrateMeters } from './survival';
import { normalizeRunStats } from './stats';
import { repairUnverifiedSites } from './hdbSites';
import poiRevision from './data/poiRevision.json';
import { BASE_ACTIVITY_PRESSURE, normalizeActivity, type ActivityState } from './activity';
import { normalizeExplorationLeads, type ExplorationLead } from './exploration';

const RUN_KEY = 'singvive.run.v7'; // v7: in-run skills (+ wipe v6 continues)
const SCORES_KEY = 'singvive.scores.v1';

const STORY_KEY = 'singvive.prologue.run.v1';
export interface SavedRun {
  prologue?: import('./prologue').Prologue;
  character: Character;
  seed: string;
  spawn: { lat: number; lng: number; name: string };
  locations: Record<string, LocationState>;
  currentPositionId: string | null;
  currentPos: { lat: number; lng: number };
  // Older v7 runs may still carry `pendingCrossing` (the removed departure
  // decision). Load ignores it: the survivor is still at the departure point.
  equipment: Equipment;
  bodyParts: BodyParts;
  meters: Meters;
  maxHp: number;
  day: number;
  hour: number;
  items: ItemInstance[];
  kills: number;
  /** Loaded rounds. Absent on saves from before firearms needed feeding. */
  rounds?: number;
  /** Tears left in your own clothes. Absent on saves from before cloth mattered. */
  clothingTears?: number;
  usedFallback: boolean;
  exploredArea: ExploredCircle[];
  /**
   * Grid cells already materialised from the island bake via on-demand expand.
   * Absent on older saves — resume treats them as empty and re-expands safely
   * (merge skips existing location ids).
   */
  expandedCells?: string[];
  /** Bake version whose cells have been expanded; old saves safely rediscover additions. */
  poiRevision?: string;
  /** Retired v7 fields, normalized to null/steady baseline when loading. */
  groundZeroId?: string | null;
  hordeLevel: number;
  /** Site heat and temporary map incidents; absent on older v7 saves. */
  activity?: ActivityState;
  evacZoneId: string | null;
  evacDeadline: number | null;
  /** Set only while the channel is dark between windows. Absent on old saves. */
  evacCooldownUntil?: number | null;
  /** Legacy v7 cargo quota; ignored by the current evacuation procedure. */
  evacDemand?: number | null;
  /** Legacy v7 cargo preference; ignored. */
  evacDemandBias?: 'fuel' | 'meds' | 'ammo' | 'balanced' | null;
  /** Legacy v7 manifest flag; does not count as contact in the new procedure. */
  evacManifestRevealed?: boolean;
  /** Contact for the current operation. Old cargo/manifest fields above are ignored. */
  evacContacted?: boolean;
  /** Explored HDB blocks, so a cleared unit stays cleared between visits. */
  hdbBlocks?: Record<string, HdbDungeon>;
  /**
   * The tunnel segment being walked right now, node graph and all. Saved live
   * rather than cached per segment: the player's position doesn't move until
   * they surface, so dropping this on reload would refund the rest of the walk.
   */
  tunnel?: TunnelRun | null;
  /** Run counter behind every tunnel rng key. @see TunnelRun.seq */
  tunnelSeq?: number;
  /** Doorway-event rate limiter, so reloading can't farm encounters. */
  eventClock?: EventClock;
  /** How each faction feels about you. Absent on saves from before standing. */
  factionStanding?: FactionStanding;
  /** Which sites are each faction's outposts (array; legacy saves may store one id). */
  outposts?: OutpostIds | Partial<Record<string, string | string[]>>;
  /** Swaps already taken today, keyed `factionId:day`. */
  traderTaken?: Record<string, string[]>;
  /** Faction jobs in hand and board lines already taken. */
  bounties?: unknown;
  bountiesTaken?: unknown;
  /** One-shot Cordon escort destination. */
  escort?: { toId: string } | null;
  /** Display-only run counters. Absent on saves written before they existed. */
  stats?: RunStats;
  /** In-run passive skills. Required on v7 saves. */
  skills: SkillsState;
  /** Practice XP banked for the current day. */
  skillDayXp: SkillDayXp;
  mapAnnotations?: MapAnnotation[];
  /** Local leads added compatibly to v7; old runs start with an empty logbook. */
  explorationLeads?: ExplorationLead[];
  /**
   * The whole timeline, every day of it. The Timeline column only renders the
   * current day; Day Logs reads the rest out of here, so it has to survive a
   * reload or the archive is empty for anyone who resumes a run.
   */
  log?: GameLogEntry[];
}

export type SaveResult = 'ok' | 'quota' | 'unavailable';

/**
 * Geometry belongs in pois.json, not here. Quota is ~5 MB; a long island
 * crossing with outlines will hit it. Callers must surface `'quota'` — swallowing
 * it leaves the player on a silently stale save.
 */
export function saveRun(run: SavedRun): SaveResult {
  try {
    localStorage.setItem(run.prologue ? STORY_KEY : RUN_KEY, JSON.stringify(run));
    return 'ok';
  } catch (err: unknown) {
    const quota =
      (err instanceof DOMException &&
        (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED')) ||
      (typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: number }).code === 22);
    return quota ? 'quota' : 'unavailable';
  }
}


function migrateFirearmSave(parsed: SavedRun): void {
  parsed.items = (parsed.items ?? []).map((inst) => {
    const defId = normalizeAmmoDefId(inst.defId);
    return defId === inst.defId ? inst : { ...inst, defId };
  });
  let eq = fullEquipment(coerceEquipment(parsed.equipment));
  const legacyRounds = parsed.rounds ?? 0;
  if (eq.mainHand) {
    const def = itemDefOrNull(eq.mainHand.defId);
    if (def?.effect.kind === 'weapon' && def.effect.ranged && !eq.firearm) {
      eq = { ...eq, firearm: eq.mainHand, mainHand: null };
    }
  }
  if (legacyRounds > 0 && eq.firearm) {
    const def = itemDefOrNull(eq.firearm.defId);
    const cap = def ? magazineSizeFor(def) : 0;
    eq = {
      ...eq,
      firearm: { ...eq.firearm, loadedRounds: Math.min(legacyRounds, cap) },
    };
  }
  parsed.equipment = eq;
  delete parsed.rounds;
}

/**
 * Migration: an item can leave the catalog between sessions — the DEV loot
 * browser deletes by id, and nothing rewrites existing saves. A run still
 * holding one used to throw inside a later migration, and the outer catch in
 * `loadRun` turned that into "no save at all": the player silently lost the
 * whole run. Drop what no longer exists and keep the rest.
 */
function dropUnknownItems(parsed: SavedRun): void {
  if (Array.isArray(parsed.items)) {
    parsed.items = parsed.items.filter(
      (inst): inst is ItemInstance => !!inst && !!itemDefOrNull(inst.defId),
    );
  }
  const eq = parsed.equipment as Record<string, ItemInstance | null> | undefined;
  if (eq && typeof eq === 'object') {
    for (const [slot, inst] of Object.entries(eq)) {
      if (inst && !itemDefOrNull(inst.defId)) eq[slot] = null;
    }
  }
}

// Older v7 saves recorded successful inventory actions as untagged English text.
const itemNames = new Set(Object.values(ITEMS).map(item => item.name));
function legacyInventoryReceipt(entry: GameLogEntry): boolean {
  if (!entry || entry.focus || entry.activityEvent || entry.crossing || entry.loot || entry.leftover) return false;
  if (entry.tone === 'info') {
    const drop = /^Dropped (?:\d+× )?(.+)\.$/.exec(entry.text);
    return !!drop && itemNames.has(drop[1]);
  }
  if (entry.tone !== 'good') return false;
  const equipped = /^Equipped (.+?)(?: \(two-handed\))?\.$/.exec(entry.text);
  if (equipped) return itemNames.has(equipped[1]);
  const made = /^Made \d+× (.+?)(?: — no room in the pack, so you carry it loose)?\.$/.exec(entry.text);
  if (made) return itemNames.has(made[1]);
  const used = /^(?:Ate|Drank|Had a|Took) (.+?)\. (?:Hunger restored|Thirst quenched|Feeling sharper|Infection pushed back|(?:Hunger|Thirst)(?:, thirst,)? and (?:thirst|energy) restored)\.$/.exec(entry.text);
  if (used) return itemNames.has(used[1]);
  return /^Prepared .+ at .+\.$/.test(entry.text);
}

export function loadRun(story = false): SavedRun | null {
  try {
    const raw = localStorage.getItem(story ? STORY_KEY : RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedRun;
    if (story !== !!parsed.prologue) return null;
    // The retired island clock must never carry escalation into a resumed run.
    parsed.hordeLevel = BASE_ACTIVITY_PRESSURE * 100;
    parsed.groundZeroId = null;
    parsed.activity = normalizeActivity(parsed.activity, (parsed.day - 1) * 24 + parsed.hour);
    if (parsed.poiRevision !== poiRevision) parsed.expandedCells = [];
    // v7 repair: keep stash IDs and positions, but never reopen an unverified
    // private building (or an old procedural site) as an HDB dungeon.
    parsed.locations = repairUnverifiedSites(parsed.locations ?? {});
    parsed.explorationLeads = normalizeExplorationLeads(parsed.explorationLeads, parsed.locations);
    // Migration: old saves may not have exploredArea
    if (!parsed.exploredArea) parsed.exploredArea = [];
    // Migration: old saves used single traitId instead of traitIds array
    const char = parsed.character as Character & { traitId?: string };
    if (!char.traitIds && char.traitId) {
      char.traitIds = [char.traitId];
      delete char.traitId;
    } else if (!char.traitIds) {
      char.traitIds = [];
    }
    // Migration: bleeding went from a boolean to a severity. An old save's
    // `true` was a bleed that never clotted and blocked all healing, so it maps
    // to `major` — resuming a run should not silently downgrade a wound.
    for (const part of Object.values(parsed.bodyParts ?? {})) {
      const legacy = part as BodyPart & { bleeding?: boolean };
      if (legacy.bleed === undefined) {
        legacy.bleed = legacy.bleeding ? 'major' : 'none';
        legacy.bleedHours = 0;
        delete legacy.bleeding;
      }
    }
    // Migration: factions were renamed (SAF→IDTF→Citizen Watch→Cordon, hawker→PP Co-op→Common Folk).
    for (const loc of Object.values(parsed.locations ?? {})) {
      loc.factionId = migrateFactionId(loc.factionId);
    }
    parsed.factionStanding = migrateStanding(parsed.factionStanding);
    parsed.traderTaken = migrateTraderTaken(parsed.traderTaken);
    // Migration: outposts went from one id per faction to an array (up to 4).
    const outposts = migrateOutposts(parsed.outposts);
    for (const faction of Object.keys(outposts) as (keyof OutpostIds)[]) {
      outposts[faction] = outposts[faction]?.filter((id) => parsed.locations[id]?.factionId === faction);
    }
    parsed.outposts = outposts;
    if (!Object.keys(parsed.outposts).length && parsed.locations) {
      parsed.outposts = pickOutposts(Object.values(parsed.locations));
    }
    // Stamp services / outpost flags on claimed sites that predate the hub model.
    if (parsed.locations && parsed.seed) {
      parsed.locations = applyFactionServices(
        parsed.locations,
        parsed.outposts ?? {},
        parsed.seed,
      );
    }
    // Migration: run counters and the persisted timeline are newer than v6 saves.
    // A resumed old run starts its stats from zero rather than back-filling
    // guesses — `kills` is the only number that survived, so seed with it.
    parsed.stats = normalizeRunStats(
      parsed.stats ?? { zombieKills: parsed.kills ?? 0 },
    );
    parsed.log = (parsed.log ?? []).filter(entry => !legacyInventoryReceipt(entry));
    parsed.meters = migrateMeters(parsed.meters as Meters & { health?: number });
    parsed.bodyParts = migrateBodyParts(parsed.bodyParts, parsed.maxHp ?? 84);
    // Must run before anything that dereferences an item definition.
    dropUnknownItems(parsed);
    migrateFirearmSave(parsed);
    // Migration: body-zone slots (hands/legs/feet) added after v6; old saves omit them.
    parsed.equipment = coerceEquipment(parsed.equipment);
    // Migration: HDB unit types renamed (residential→flat, …); maze blocks become strips.
    if (parsed.hdbBlocks) {
      const next: Record<string, HdbDungeon> = {};
      for (const [id, block] of Object.entries(parsed.hdbBlocks)) {
        if (parsed.locations[id]?.category !== 'residential') continue;
        next[id] = migrateHdbDungeon(block);
      }
      parsed.hdbBlocks = next;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearRun(story = false): void {
  try {
    localStorage.removeItem(story ? STORY_KEY : RUN_KEY);
  } catch {
    /* ignore */
  }
}

/** Wrapper written by `exportRunJson`, so an imported file can be recognised
 *  rather than trusted blind. */
interface RunExport {
  app: 'singvive';
  kind: 'run';
  version: string;
  savedAt: string;
  run: SavedRun;
}

/**
 * The current save as a downloadable string, or null when there is none.
 *
 * Callers must `flushPersist()` first: run writes are debounced, so reading the
 * key mid-run without a flush hands the player a save several seconds stale.
 */
export function exportRunJson(): string | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(RUN_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let run: SavedRun;
  try {
    run = JSON.parse(raw) as SavedRun;
  } catch {
    return null;
  }
  const payload: RunExport = {
    app: 'singvive',
    kind: 'run',
    version: RUN_KEY,
    savedAt: new Date().toISOString(),
    run,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Write an exported file back into the continue slot.
 *
 * Only the shape is checked here. Field-level repair is `loadRun`'s job — it
 * already runs a forgiving migration chain over whatever it finds, so a stale
 * or hand-edited file degrades into "no save" rather than a crash. A bare
 * `SavedRun` is accepted too, since that is what the old crash-screen dumps
 * and any hand-rolled backup look like.
 */
export function importRunJson(text: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return false;
  }
  if (!parsed || typeof parsed !== 'object') return false;
  const wrapper = parsed as Partial<RunExport>;
  const run = (wrapper.app === 'singvive' ? wrapper.run : parsed) as SavedRun | undefined;
  if (!run || typeof run !== 'object' || run.prologue) return false;
  if (
    !run.character ||
    typeof run.seed !== 'string' ||
    !run.meters ||
    typeof run.day !== 'number'
  ) {
    return false;
  }
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(run));
    return true;
  } catch {
    return false;
  }
}

/**
 * Wipes the on-device board. The worldwide board (src/api/scores.ts) is a
 * server record and is untouched, and the `singvive.posted.v1:*` dedupe keys
 * stay put — clearing those would let an already-posted score go up twice.
 */
export function clearHighScores(): void {
  try {
    localStorage.removeItem(SCORES_KEY);
  } catch {
    /* ignore */
  }
}

export function loadHighScores(): HighScore[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    const list = raw ? (JSON.parse(raw) as HighScore[]) : [];
    return list.sort((a, b) => b.score - a.score).slice(0, 10);
  } catch {
    return [];
  }
}

export function addHighScore(score: HighScore): HighScore[] {
  const list = loadHighScores();
  list.push(score);
  const sorted = list.sort((a, b) => b.score - a.score).slice(0, 10);
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(sorted));
  } catch {
    /* ignore */
  }
  return sorted;
}
