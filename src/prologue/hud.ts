import type { Prologue } from '../game/prologue';
import { lessonOrder } from './story';

// Derive the visible controls from the saved story position. Never replace a
// player's HUD preferences or change the cursor numbering of existing saves.
export function lessonHud(progress: Prologue | null, introduction: number, searching: boolean) {
  const beats = lessonOrder(progress);
  const position = (name: string) => beats.findIndex(b => 'lesson' in b && b.lesson === name);
  const cursor = progress?.cursor ?? Infinity;
  const search = position('search');
  const first = cursor === search && !progress?.learned.search && !searching;
  const full = cursor >= beats.length;
  return {
    opening: cursor < search,
    clock: cursor >= search,
    vitals: cursor >= search && (!first || introduction >= 1),
    here: cursor >= search && (!first || introduction >= 2),
    timeline: searching || cursor > search,
    pack: cursor >= position('drink'),
    travel: cursor >= position('shop'),
    body: cursor >= position('contact'),
    craft: cursor >= position('craft'),
    rest: cursor >= position('receipt'),
    rail: cursor >= position('planner'),
    objective: cursor >= position('locate'),
    full,
  };
}

export type LessonHud = ReturnType<typeof lessonHud>;
