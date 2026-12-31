import type { LocationState } from './types';

export function effectiveDanger(loc: LocationState, disturbance = 0): number {
  return loc.currentDanger + disturbance;
}
