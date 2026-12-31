import type { LocationState } from './types';
import type { LootStack } from './loot';
import { haversine } from './overpass';

import type { HdbDungeon, HdbFloor } from './hdbDungeon';
import { isVerifiedHdb } from './hdbSites';

export const LEGACY_FLAT = 'story/flat';
export const FLAT = 'way/103406334';
export const NEIGHBOUR = '07-02';
export const SHOP = 'story/shop';
export const PHARMACY = 'story/pharmacy';
export const BISHAN = 'mrt/CC15';
export const BRADDELL = 'mrt/NS18';

export type Lesson = 'heat' | 'descend' | 'leaveBlock' | 'search' | 'drink' | 'eat' | 'shop' | 'equip' | 'contact'
  | 'craft' | 'treat' | 'rahim' | 'receipt' | 'station' | 'planner' | 'locate';
export type Gift = 'share' | 'help' | 'leave';
export interface Prologue {
  cursor: number;
  /** Absent in saves made before the landing lesson. */
  downstairs?: true;
  learned: Partial<Record<Lesson, true>>;
  gift?: Gift;
  fled?: boolean;
}

export function storySites(zh: boolean): Record<string, LocationState> {
  const spawn = { lat: 1.34838, lng: 103.85092 };
  function site(id: string, name: string, category: LocationState['category'], lat: number, lng: number): LocationState {
    return {
      id, name, lat, lng, category, size: 'small', baseDanger: 1, currentDanger: 1,
      remainingSearches: 1, exhausted: false, cleared: false, looted: false,
      factionId: null, isFactionRevealed: true, isMrtStation: false,
      identified: id === FLAT, visited: id === FLAT, discovered: id === FLAT, lastSeen: null,
      distanceFromSpawn: Math.round(haversine(spawn.lat, spawn.lng, lat, lng)),
    };
  }
  return {
    [FLAT]: site(FLAT, zh ? '七楼角头单位' : 'Corner flat · Level 7', 'housing', spawn.lat, spawn.lng),
    [SHOP]: site(SHOP, zh ? '杂货店' : 'Provision shop', 'convenience', 1.34862, 103.85008),
    [PHARMACY]: site(PHARMACY, zh ? '药房' : 'Pharmacy', 'pharmacy', 1.34965, 103.84972),
  };
}

// These are rolls for the normal search session. Nothing goes straight into
// the player's pack and the player can leave any item behind.
export function storyLoot(id: string): LootStack[] | undefined {
  if (id === FLAT) return [{ defId: 'water_bottle', count: 2 }, { defId: 'snacks', count: 1 }];
  if (id === LEGACY_FLAT) return [
    { defId: 'water_bottle', count: 2 }, { defId: 'snacks', count: 1 },
    { defId: 'pipe_wrench', count: 1 },
  ];
  if (id === SHOP) return [{ defId: 'cloth_rags', count: 2 }];
  if (id === PHARMACY) return [{ defId: 'cloth_rags', count: 1 }];
}

// Real storeys 01, 04 and 07 are open. The two sealed spans each occupy one row.
export function storyBlock(loc: LocationState, zh: boolean): HdbDungeon {
  if (loc.id !== FLAT || !isVerifiedHdb(loc.id, loc.lat, loc.lng)) throw new Error('Invalid story block');
  const floors: HdbFloor[] = [1, 2, 4, 5, 7].map((storey, i) => ({
    level: i + 1, storey, layoutType: 'slab', heatLevel: 0, units: [], sealed: null,
  }));
  for (const i of [1, 3]) {
    const start = floors[i].storey!;
    floors[i].span = [start, start + 1];
    floors[i].sealed = { kind: 'welded' };
  }
  floors[0].groundKind = 'void_open';
  floors[4].units = [
    { id: '07-01', label: '#07-01', type: 'flat', column: 0, entry: 'open', available: false, state: 'cleared' },
    { id: NEIGHBOUR, label: '#07-02', type: 'flat', column: 1, entry: 'ajar', available: true, state: 'unexplored' },
  ];
  return {
    v: 2, locationId: loc.id, name: zh ? '碧山组屋' : 'Bishan HDB', archetype: 'estate',
    baseDanger: 1, height: floors.length, realStoreys: 7, floors, groundKind: 'void_open',
    pos: { level: 5 }, currentLevel: 5, revealedLevels: [1, 3, 5], visited: [5], blockHeat: 0, moveSeq: 0,
  };
}
