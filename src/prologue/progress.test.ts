import { expect, it } from 'vitest';
import { advance, initial, type Progress } from './progress';
import { chapters, story, type Action } from './story';

it('completes every scripted route with supplies for each action', () => {
  const needs: Partial<Record<Action, string>> = {
    drink: 'water_bottle', eat: 'snacks', equip: 'pipe_wrench', tear: 'cloth_rags',
    treat: 'improvised_bandage', help: 'improvised_bandage', share: 'water_bottle',
  };
  let routes = 0;
  function follow(s: Progress) {
    if (s.history.length > 100) throw new Error('Story loop');
    const beat = story(s.done)[s.chapter][s.step];
    if (!('options' in beat)) {
      follow(advance(s, 'next'));
      return;
    }
    for (const action of beat.options) {
      if (needs[action]) {
        expect(s.items.some(item => item.defId === needs[action])).toBe(true);
      }
      const after = advance(s, action);
      if (action === 'finish') {
        expect(after.chapter).toBe(chapters.length);
        expect(after.site).toBe(3);
        expect(after.minutes).toBeLessThan(18 * 60);
        routes++;
      } else {
        follow(after);
      }
    }
  }
  follow(initial());
  expect(routes).toBe(30);
});

it('rejects out-of-order actions', () => {
  const state = initial();
  expect(advance(state, 'locate')).toBe(state);
});
