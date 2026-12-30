import { memo } from 'react';
import { useGame } from '../game/store';
import type { TimeOfDay, WeatherKind } from '../game/types';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { twilightFor } from '../map/atmosphere';

/** Keep the gameplay night wash independent of weather and cosmetic twilight. */
function TimeOfDayFxInner({ time, weather }: { time: TimeOfDay; weather: WeatherKind }) {
  const hour = useGame((s) => Math.floor(s.hour * 4) / 4);
  const still = useReducedMotion();
  const { dawn, sunset } = twilightFor(hour, weather);

  return (
    <div className="tod-root pointer-events-none absolute inset-0 z-[465] overflow-hidden"
      style={{ transitionDuration: still ? '0s' : '1.8s' }} aria-hidden>
      <div className="tod-night" style={{ opacity: time === 'night' ? 1 : 0 }} />
      <div className="tod-dawn" style={{ opacity: dawn }} />
      <div className="tod-dusk" style={{ opacity: time === 'dusk' ? 0.25 + sunset * 0.75 : sunset }} />
    </div>
  );
}

export const TimeOfDayFx = memo(TimeOfDayFxInner);
