import { describe, expect, it } from 'vitest';
import { lessonHud } from './hud';
import { story } from './story';

const beats = story({ cursor: 0, learned: {} }).flat();
function at(lesson: string, intro = 0, searching = false) {
  const cursor = beats.findIndex(b => 'lesson' in b && b.lesson === lesson);
  expect(cursor).toBeGreaterThanOrEqual(0);
  return lessonHud({ cursor, learned: {} }, intro, searching);
}

describe('prologue HUD', () => {
  it('keeps the opening map clear, then introduces one control at a time', () => {
    const { opening, ...controls } = lessonHud({ cursor: 0, learned: {} }, 0, false);
    expect(opening).toBe(true);
    expect(Object.values(controls).some(Boolean)).toBe(false);
    expect(at('search')).toMatchObject({ clock: true, vitals: false, here: false });
    expect(at('search', 1)).toMatchObject({ vitals: true, here: false });
    expect(at('search', 2)).toMatchObject({ here: true, timeline: false });
    expect(at('search', 0, true)).toMatchObject({ here: true, timeline: true, pack: false });
  });

  it('restores the tools introduced by each saved lesson', () => {
    expect(at('drink')).toMatchObject({ pack: true, travel: false });
    expect(at('shop')).toMatchObject({ travel: true, body: false });
    expect(at('contact')).toMatchObject({ body: true, craft: false });
    expect(at('craft')).toMatchObject({ craft: true, rest: false });
    expect(at('receipt')).toMatchObject({ rest: true, rail: false });
    expect(at('planner')).toMatchObject({ rail: true, objective: false });
    expect(at('locate')).toMatchObject({ objective: true, full: false });
  });

  it('keeps map travel hidden until the player leaves the block', () => {
    const progress = { cursor: 0, learned: {}, downstairs: true } as const;
    const script = story(progress).flat();
    for (const name of ['equip', 'heat', 'descend', 'leaveBlock', 'shop']) {
      const cursor = script.findIndex(b => 'lesson' in b && b.lesson === name);
      expect(cursor).toBeGreaterThan(0);
      expect(lessonHud({ ...progress, cursor }, 0, false)).toMatchObject({ pack: true, travel: name === 'shop' });
    }
  });

  it('leaves regular and completed runs unrestricted', () => {
    const solo = lessonHud(null, 0, false);
    expect(solo.full).toBe(true);
    expect(lessonHud({ cursor: beats.length + 1, learned: {} }, 0, false)).toEqual(solo);
  });
});
