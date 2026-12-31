import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useGame } from './store';
import { cancelPersist, flushPersist } from './persistRun';
import { loadRun } from './storage';
import { BISHAN, BRADDELL, FLAT, NEIGHBOUR, PHARMACY, SHOP } from './prologue';
import { countOf } from './crafting';
import { routeLandPath } from './route';
import { walkabilityOf } from './playable';
import { currentLesson, story, storyDestination } from '../prologue/story';
import type { Lesson } from './prologue';

const game = useGame.getState;
const saved = new Map<string, string>();
const solo = 'singvive.run.v7';

beforeEach(async () => {
  vi.useFakeTimers();
  saved.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  vi.stubGlobal('fetch', async (url: string) => {
    const file = url.split('/').pop();
    if (!['mrt.json', 'zones.json', 'hazard-sites.json', 'hazard-areas.json'].includes(file ?? '')) {
      return new Response(null, { status: 404 });
    }
    return new Response(readFileSync('public/' + file, 'utf8'));
  });
  game().resetToMenu();
  saved.set(solo, 'untouched');
  expect(await game().startPrologue(true)).toBe(true);
});
afterEach(() => {
  cancelPersist();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function loot() {
  expect(game().pendingSearch).toBeTruthy();
  for (let i = 0; i < 10; i++) {
    vi.advanceTimersByTime(5000);
    game().tickSearch();
  }
  game().takeAllFound();
  expect(game().pendingSearch).toBeNull();
}
const uid = (id: string) => game().items.find(i => i.defId === id)!.uid;

function nextLesson() {
  const before = game().prologue!.cursor;
  do {
    game().storyNext(game().prologue!.cursor);
    if (game().prologue!.cursor > before + 12) throw new Error('Missing story task');
  } while (!currentLesson(game().prologue));
  return currentLesson(game().prologue);
}

function enterLanding() {
  const beats = story(game().prologue!).flat();
  const cursor = beats.findIndex(b => 'lesson' in b && b.lesson === 'eat');
  useGame.setState({ prologue: { ...game().prologue!, cursor } });
  expect(nextLesson()).toBe('equip');
  expect(game().hdb?.floors.filter(f => !f.sealed).map(f => f.storey)).toEqual([1, 4, 7]);
  game().setHdbSelUnit(NEIGHBOUR);
  game().hdbBreach(NEIGHBOUR);
}

it('routes through playable sites and uses real search, equipment, inventory and saves', async () => {
  const path = [FLAT, SHOP, PHARMACY, BISHAN, BRADDELL].map(id => game().locations[id]);
  for (const [i, site] of path.entries()) {
    expect(walkabilityOf(site.lat, site.lng)).toBe('ok');
    if (i) expect(routeLandPath(path[i-1], site)).toBeTruthy();
  }
  game().enter();
  game().abortSearch();
  expect(game().locations[FLAT].exhausted).toBe(false);
  game().enter();
  loot();
  const thirst = game().meters.thirst;
  game().applyItem(uid('water_bottle'));
  game().applyItem(uid('snacks'));
  expect(countOf(game().items, 'pipe_wrench')).toBe(0);
  enterLanding();
  loot();
  const wrench = uid('pipe_wrench');
  expect(game().moveItem(wrench, FLAT, 0, 0, false)).toBe(false);
  game().transferItem(wrench, FLAT);
  game().dropItem(wrench);
  expect(countOf(game().items, 'pipe_wrench')).toBe(1);
  game().equipItem(uid('pipe_wrench'), 'mainHand');
  expect(game().meters.thirst).toBeGreaterThan(thirst);
  expect(game().equipment.mainHand?.defId).toBe('pipe_wrench');
  expect(game().prologue?.learned).toMatchObject({ search: true, drink: true, eat: true, equip: true });
  expect(nextLesson()).toBe('heat');
  expect(game().hdb!.blockHeat).toBeGreaterThan(0);
  game().hdbTravel(1);
  expect(game().hdb!.currentLevel).toBe(5);
  game().resetToMenu();
  expect(loadRun(true)?.prologue?.downstairs).toBe(true);
  await game().startPrologue();
  expect(game().equipment.mainHand?.defId).toBe('pipe_wrench');
  expect(currentLesson(game().prologue)).toBe('heat');
  expect(game().hdb!.currentLevel).toBe(5);
  game().storyLearn('heat');
  expect(nextLesson()).toBe('descend');
  const hour = game().hour;
  game().hdbTravel(3);
  expect(game().hour).toBe(hour);
  game().hdbTravel(1);
  expect(game().hour).toBeGreaterThan(hour);
  expect(game().combat).toBeNull();
  expect(nextLesson()).toBe('leaveBlock');
  game().resetToMenu();
  await game().startPrologue();
  expect(game().hdb!.currentLevel).toBe(1);
  game().hdbLeave();
  expect(game().hdb).toBeNull();
  expect(nextLesson()).toBe('shop');
  game().travel(SHOP);
  expect(game().travelAnim?.toId).toBe(SHOP);
  vi.advanceTimersByTime(game().travelAnim!.durationMs + 1);
  expect(game().evacZoneId).toBeNull();
  game().abandonRun();
  flushPersist();
  expect(loadRun(true)).toBeNull();
  expect(saved.get(solo)).toBe('untouched');
});

it('reopens the neighbour after leaving the wrench or saving mid-search', async () => {
  enterLanding();
  game().abortSearch();
  game().hdbBreach(NEIGHBOUR);
  expect(game().pendingSearch?.hdbUnit?.unitId).toBe(NEIGHBOUR);
  game().resetToMenu();
  await game().startPrologue();
  game().setHdbSelUnit(NEIGHBOUR);
  game().hdbBreach(NEIGHBOUR);
  loot();
  expect(countOf(game().items, 'pipe_wrench')).toBe(1);
});

const script = story({ cursor: 0, learned: {} }).flat();
function atLesson(lesson: Lesson) {
  const cursor = script.findIndex(b => 'lesson' in b && b.lesson === lesson);
  expect(cursor).toBeGreaterThanOrEqual(0);
  useGame.setState({ prologue: { cursor, learned: {} } });
}

it('rejects shortcuts and empty-ground walks without spending time or energy', () => {
  const { hour, meters } = game();
  game().travel(SHOP);
  expect(game().travelAnim).toBeNull();
  atLesson('shop');
  game().travel(PHARMACY);
  game().travel(BISHAN);
  game().trek(game().locations[SHOP].lat, game().locations[SHOP].lng);
  expect(game().travelAnim).toBeNull();
  expect(game().hour).toBe(hour);
  expect(game().meters.energy).toBe(meters.energy);
  atLesson('equip');
  expect(storyDestination(game().prologue, true)).toBeNull();
  expect(storyDestination(game().prologue, false)).toBe('story/flat');
});

it('keeps the tunnel closed and releases the map only after Keep playing', () => {
  const { lat, lng } = game().locations[BISHAN];
  useGame.setState({ currentPositionId: BISHAN, currentPos: { lat, lng } });
  atLesson('planner');
  game().tunnelEnter('NS18');
  expect(game().tunnel).toBeNull();
  game().storyLearn('planner');
  expect(game().evacZoneId).toBe(BRADDELL);
  useGame.setState({ prologue: { cursor: script.length, learned: {} } });
  game().travel(PHARMACY);
  expect(game().travelAnim).toBeNull();
  game().storyNext(script.length);
  game().travel(PHARMACY);
  expect(game().travelAnim?.toId).toBe(PHARMACY);
  vi.advanceTimersByTime(game().travelAnim!.durationMs + 1);
});

it('advances the route only when the actual walk completes', () => {
  atLesson('shop');
  const energy = game().meters.energy;
  game().travel(SHOP);
  expect(game().currentPositionId).toBe(FLAT);
  expect(game().prologue?.learned.shop).toBeUndefined();
  expect(game().travelAnim?.toId).toBe(SHOP);
  vi.advanceTimersByTime(game().travelAnim!.durationMs + 1);
  expect(game().currentPositionId).toBe(SHOP);
  expect(game().meters.energy).toBeLessThan(energy);
  expect(game().prologue?.learned.shop).toBe(true);
});

it('walks the remaining route in order and awards the medicine once at Bishan', () => {
  const shop = game().locations[SHOP];
  useGame.setState({ currentPositionId: SHOP, currentPos: { lat: shop.lat, lng: shop.lng } });
  atLesson('receipt');
  game().travel(BISHAN);
  expect(game().travelAnim).toBeNull();
  game().travel(PHARMACY);
  vi.advanceTimersByTime(game().travelAnim!.durationMs + 1);
  expect(game().currentPositionId).toBe(PHARMACY);
  game().enter();
  loot();
  expect(game().prologue?.learned.receipt).toBe(true);
  atLesson('station');
  const meds = countOf(game().items, 'painkillers');
  game().travel(BISHAN);
  vi.advanceTimersByTime(game().travelAnim!.durationMs + 1);
  expect(game().currentPositionId).toBe(BISHAN);
  expect(game().prologue?.learned.station).toBe(true);
  expect(countOf(game().items, 'painkillers')).toBe(meds + 1);
  game().travel(BISHAN);
  expect(game().travelAnim).toBeNull();
});

it('keeps a tutorial death off the leaderboard and out of the survival slot', () => {
  const shop = game().locations[SHOP];
  useGame.setState({ currentPositionId: SHOP, currentPos: { lat: shop.lat, lng: shop.lng } });
  game().enter();
  useGame.setState({ combat: { ...game().combat!, over: true, outcome: 'dead' } });
  game().combatContinue();
  flushPersist();
  expect(game().phase).toBe('death');
  expect(loadRun(true)).toBeNull();
  expect(saved.get(solo)).toBe('untouched');
  expect(saved.has('singvive.scores.v1')).toBe(false);
});

it('runs a shop encounter and charges the actual recipe, care and gift', () => {
  game().enter();
  loot();
  enterLanding();
  loot();
  game().equipItem(uid('pipe_wrench'), 'mainHand');
  useGame.setState({ hdb: null });
  const shop = game().locations[SHOP];
  useGame.setState({currentPositionId: SHOP, currentPos: {lat: shop.lat, lng: shop.lng}});
  game().enter();
  const fight = game().combat!;
  expect(fight.awaitingStance).toBe(true);
  // Resolve a known outcome without relying on a random hit roll.
  useGame.setState({ combat: { ...fight, over: true, outcome: 'win' } });
  game().combatContinue();
  loot();
  expect(countOf(game().items, 'cloth_rags')).toBe(2);
  game().craftItem('bandages');
  expect(countOf(game().items, 'cloth_rags')).toBe(0);
  expect(countOf(game().items, 'improvised_bandage')).toBe(2);
  game().applyItem(uid('improvised_bandage'), 'leftArm');
  expect(game().bodyParts.leftArm.bleed).toBe('none');
  game().storyGift('help');
  expect(countOf(game().items, 'improvised_bandage')).toBe(0);
  expect(game().prologue?.learned).toMatchObject({contact: true, craft: true, treat: true, rahim: true});
  expect(saved.get(solo)).toBe('untouched');
});
