import { BISHAN, FLAT, LEGACY_FLAT, PHARMACY, SHOP, type Lesson, type Prologue } from '../game/prologue';

export const chapters = [
  'ui.prologue.chapterFlat', 'ui.prologue.chapterStreet', 'ui.prologue.chapterShop',
  'ui.prologue.chapterWound', 'ui.prologue.chapterPharmacy', 'ui.prologue.chapterStation',
];

export const cast = [
  'ui.prologue.mei', 'ui.prologue.mei', 'ui.prologue.you', 'ui.prologue.you',
  'ui.prologue.rahim', 'ui.prologue.rahim', 'ui.prologue.doctor', 'ui.prologue.doctor',
];

export type Line = { portrait?: number; text: string; paper?: string; memory?: boolean };
const say = (portrait: number, text: string, memory = false): Line => ({ portrait, text, memory });
const scene = (text: string): Line => ({ text });
const note = (paper: string, text: string): Line => ({ paper, text });

export type Task = { lesson: Lesson; prompt: string; site?: string; panel?: 'inventory' | 'craft' | 'objective' };
type Beat = Line | Task;
export function story(p: Prologue): Beat[][] {
  const flat = p.downstairs ? FLAT : LEGACY_FLAT;
  return [
    [
      scene('ui.prologue.shelters'),
      scene('ui.prologue.gate'),
      say(2, 'ui.prologue.wake'),
      scene('ui.prologue.missing'),
      note('ui.prologue.notebook', 'ui.prologue.firstNote'),
      say(2, 'ui.prologue.pillow'),
      { lesson: 'search', site: flat, prompt: 'ui.prologue.search' },
      say(0, 'ui.prologue.mattresses', true),
      say(3, 'ui.prologue.luxury', true),
      say(1, 'ui.prologue.sleep', true),
      scene('ui.prologue.rain'),
      { lesson: 'drink', panel: 'inventory', site: flat, prompt: 'ui.prologue.drink' },
      { lesson: 'eat', panel: 'inventory', site: flat, prompt: 'ui.prologue.eat' },
    ],
    p.downstairs ? [
      say(2, 'ui.prologue.sevenFloors'),
      scene('ui.prologue.ajar'),
      { lesson: 'equip', panel: 'inventory', prompt: 'ui.prologue.equip' },
      scene('ui.prologue.clang'),
      { lesson: 'heat', prompt: 'ui.prologue.heat' },
      { lesson: 'descend', prompt: 'ui.prologue.descend' },
      scene('ui.prologue.bicycle'),
      { lesson: 'leaveBlock', prompt: 'ui.prologue.leaveBlock' },
      scene('ui.prologue.deckUmbrella'),
      say(2, 'ui.prologue.walkway'),
      { lesson: 'shop', site: SHOP, prompt: 'ui.prologue.travel' },
    ] : [
      say(2, 'ui.prologue.walkway'),
      { lesson: 'shop', site: SHOP, prompt: 'ui.prologue.travel' },
      scene('ui.prologue.umbrella'),
      { lesson: 'equip', panel: 'inventory', site: flat, prompt: 'ui.prologue.equip' },
    ],
    [
      scene('ui.prologue.shutter'),
      { lesson: 'contact', site: SHOP, prompt: 'ui.prologue.contact' },
      scene(p.fled ? 'ui.prologue.fled' : 'ui.prologue.won'),
      say(4, 'ui.prologue.warning'),
      say(2, 'ui.prologue.ask'),
      say(5, 'ui.prologue.biscuits'),
      say(2, 'ui.prologue.half'),
      say(4, 'ui.prologue.pharmacyLead'),
    ],
    [
      say(4, 'ui.prologue.cupboard'),
      { lesson: 'craft', panel: 'craft', site: SHOP, prompt: 'ui.prologue.craft' },
      { lesson: 'treat', panel: 'inventory', prompt: 'ui.prologue.treat' },
      say(4, 'ui.prologue.rest'),
      { lesson: 'rahim', prompt: 'ui.prologue.choice' },
      say(p.gift === 'leave' ? 4 : 5, p.gift === 'leave' ? 'ui.prologue.leave' : 'ui.prologue.helped'),
    ],
    [
      { lesson: 'receipt', site: PHARMACY, prompt: 'ui.prologue.receipt' },
      note('ui.prologue.clinicNotice', 'ui.prologue.relocation'),
      say(2, 'ui.prologue.home'),
      { lesson: 'station', site: BISHAN, prompt: 'ui.prologue.station' },
    ],
    [
      scene('ui.prologue.redCross'),
      say(6, 'ui.prologue.hands'),
      say(2, 'ui.prologue.plea'),
      say(0, 'ui.prologue.meiReply'),
      say(6, 'ui.prologue.evacuation'),
      scene('ui.prologue.medicine'),
      say(1, 'ui.prologue.lastWords'),
      say(3, 'ui.prologue.promise'),
      { lesson: 'planner', site: BISHAN, prompt: 'ui.prologue.planner' },
      say(6, 'ui.prologue.braddell'),
      scene('ui.prologue.radio'),
      { lesson: 'locate', panel: 'objective', prompt: 'ui.prologue.locate' },
      say(7, 'ui.prologue.board'),
      say(3, 'ui.prologue.holdOn'),
    ],
  ];
}

// Dialogue branches change the speaker and wording, never the lesson order.
// Only the explicit "Keep playing" choice releases the route lock.
const legacy = story({ cursor: 0, learned: {} }).flat();
const downstairs = story({ cursor: 0, learned: {}, downstairs: true }).flat();
export const lessonOrder = (p: Prologue | null) => p?.downstairs ? downstairs : legacy;
export function currentLesson(p: Prologue | null) {
  const beat = p && lessonOrder(p)[p.cursor];
  return beat && 'lesson' in beat ? beat.lesson : null;
}
export function onStoryRoute(p: Prologue | null) {
  return !!p && p.cursor <= lessonOrder(p).length;
}

export function storyDestination(p: Prologue | null, hasWrench: boolean) {
  if (!p) return null;
  const beat = lessonOrder(p)[p.cursor];
  if (!beat || !('lesson' in beat) || p.learned[beat.lesson]) return null;
  // A missed wrench is the one reason to retrace the walk to the flat.
  if (beat.lesson === 'equip' && hasWrench) return null;
  return beat.site ?? null;
}
