import { RECIPES } from '../game/crafting';
import { addToGrid } from '../game/inventory';
import { itemDef } from '../game/loot';
import type { ItemInstance } from '../game/types';
import { story, type Action } from './story';

export const checkpoint = 'singvive.prologue.v1';
const recipe = RECIPES.find(r => r.id === 'bandages')!;
export type Input = Action | 'next';

export function initial() {
  return {
    chapter: 0, step: 0, site: 0, minutes: 14 * 60 + 37,
    energy: 56, food: 24, hydration: 12, items: [] as ItemInstance[],
    history: [] as Input[], done: [] as Action[],
  };
}
export type Progress = ReturnType<typeof initial>;

// Rebuild from accepted inputs only. Never hydrate a survival run or trust stored item data.
export function advance(previous: Progress, input: Input): Progress {
  const { chapter, step } = previous;
  const beats = story(previous.done)[chapter];
  const beat = beats[step];
  if ('options' in beat ? input === 'next' || !beat.options.includes(input) : input !== 'next') {
    return previous;
  }
  const s = { ...previous, history: [...previous.history, input] };
  if (input !== 'next') s.done = [...previous.done, input];
  function add(id: string, amount = 1) {
    // Use the fixed 3×3 grid, independent of any survivor's equipped bag mask.
    s.items = addToGrid(s.items, 'prologue', id, amount).items;
  }
  function spend(id: string, amount = 1) {
    let left = amount;
    s.items = s.items.map(item => {
      if (item.defId !== id || !left) return item;
      const used = Math.min(left, item.stack);
      left -= used;
      return { ...item, stack: item.stack - used };
    }).filter(item => item.stack > 0);
  }
  switch (input) {
    case 'search':
    case 'receipt': s.minutes += 10; break;
    case 'take': add('water_bottle'); add('snacks'); break;
    case 'drink': {
      const effect = itemDef('water_bottle').effect;
      if (effect.kind === 'water') s.hydration += effect.thirst;
      spend('water_bottle');
      break;
    }
    case 'eat': {
      const effect = itemDef('snacks').effect;
      if (effect.kind === 'food') s.food += effect.hunger;
      spend('snacks');
      break;
    }
    case 'pack': add('water_bottle'); break;
    case 'walk':
      s.site++;
      s.minutes += 8;
      s.energy -= 6;
      s.food -= 2;
      s.hydration -= 3;
      break;
    case 'wrench': add('pipe_wrench'); break;
    case 'equip': spend('pipe_wrench'); break;
    case 'rags': add('cloth_rags', 2); break;
    case 'tear':
      for (const [id, count] of Object.entries(recipe.inputs)) spend(id, count);
      add(recipe.outputDefId, recipe.outputCount);
      s.minutes += recipe.hours * 60;
      break;
    case 'help': s.minutes += 10; spend('improvised_bandage'); break;
    case 'treat': spend('improvised_bandage'); break;
    case 'share': spend('water_bottle'); break;
    case 'rest': s.minutes += 20; s.energy += 15; break;
  }
  s.step++;
  // Flee skips the stance lesson, so check the branch after applying the choice.
  if (s.step === story(s.done)[chapter].length) {
    s.step = 0;
    s.chapter++;
  }
  return s;
}

export function resume(): Progress {
  let state = initial();
  try {
    const saved = JSON.parse(localStorage.getItem(checkpoint) ?? '[]');
    if (Array.isArray(saved)) {
      for (const input of saved.slice(0, 150)) {
        if (input === 'finish') break;
        const next = advance(state, input);
        if (next === state) break;
        state = next;
      }
    }
  } catch { /* Storage is optional. */ }
  return state;
}
