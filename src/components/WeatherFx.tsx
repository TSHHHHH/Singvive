import { memo } from 'react';
import { useSetting } from '../game/settings';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { TimeOfDay, WeatherKind } from '../game/types';
import { useAtmosphere, type WeatherDom } from './useAtmosphere';

// ---------------------------------------------------------------------------
// Diegetic weather over the map.
//
// Performance is the whole design here. There are no particles, no canvas, no
// per-frame JS: each effect uses gradients or tiled textures animated
// with `transform`/`opacity` only. Those two properties are handled on the
// compositor, so the layer is rasterised once and the map canvas underneath
// is never invalidated — the same rule the vignettes in index.css follow.
// Moving sheets are oversized (rain: three depth sheets); static tints stay
// viewport-sized. Total cost: <=6 DOM nodes, 0 JS per frame.
//
// The layers live in index.css (.wx-*).
//
// In the 3D view the weather moves into the world (src/map/atmosphere.ts): the
// map's light and sky carry the tint, so the static washes drop out. What
// stays here is what only the DOM can draw — the moving sheets, a depth haze
// across the top of the tilted view, and the lightning bloom the driver
// flashes in step with the buildings.
// ---------------------------------------------------------------------------

// Reduced motion does not mean "freeze": a frozen rain sheet is a static hatch
// across the map, worse to look at than the thing it is sparing you. When
// motion is off we swap in still tints instead — see `stillLayersFor`.

/** Rain falls in depth layers at their own speeds (index.css, .wx-rain-*). */
const RAIN_SUBTLE = ['wx-rain-far', 'wx-rain-back'];
const RAIN_FULL = ['wx-rain-far', 'wx-rain-back', 'wx-rain-near'];

/** Full haze adds a faster foreground bank. */
function layersFor(kind: WeatherKind, time: TimeOfDay, subtle: boolean): string[] {
  switch (kind) {
    case 'rain':
      return subtle ? RAIN_SUBTLE : ['wx-wet-still', ...RAIN_FULL];
    case 'thunderstorm':
      return subtle ? [...RAIN_SUBTLE, 'wx-flash'] : ['wx-overcast', ...RAIN_FULL, 'wx-flash'];
    case 'haze':
      return subtle ? ['wx-mist'] : ['wx-mist', 'wx-mist-near'];
    case 'cloudy':
      return subtle ? ['wx-overcast'] : ['wx-overcast', 'wx-cloud-shadow'];
    case 'heat':
      return time === 'night' ? ['wx-heat-shimmer'] : ['wx-heat-glare', 'wx-heat-shimmer'];
    case 'clear':
      return [];
  }
}

/** Still fog keeps its texture. Drop streaks, shimmer and lightning disappear. */
function stillLayersFor(kind: WeatherKind, time: TimeOfDay): string[] {
  switch (kind) {
    case 'rain':
      return ['wx-wet-still'];
    case 'thunderstorm':
      return ['wx-wet-still', 'wx-overcast'];
    case 'haze':
      return ['wx-mist'];
    case 'cloudy':
      return ['wx-overcast'];
    case 'heat':
      return time === 'night' ? [] : ['wx-heat-glare'];
    case 'clear':
      return [];
  }
}

/** These effects complement the native 3D light and sky. */
const WORLD_OVERLAYS = new Set([
  'wx-rain-far', 'wx-rain-back', 'wx-rain-near', 'wx-mist', 'wx-mist-near',
  'wx-heat-shimmer', 'wx-cloud-shadow',
]);

function WeatherFxInner({
  kind,
  time,
  view3d = false,
  dom,
}: {
  kind: WeatherKind;
  time: TimeOfDay;
  /** The 3D view is on: tints come from the map's light, see Atmosphere3d. */
  view3d?: boolean;
  dom?: WeatherDom;
}) {
  const mode = useSetting('weatherFx');
  const still = useReducedMotion();
  const { atmos, lightning } = useAtmosphere(kind, time, view3d);
  if (mode === 'off' || kind === 'clear') return null;

  const layers = still ? stillLayersFor(kind, time) : layersFor(kind, time, mode === 'subtle');

  if (view3d && dom) {
    return (
      <div data-weather={kind} data-still={still} data-mode={mode} className="wx-root pointer-events-none absolute inset-0 z-[460] overflow-hidden">
        {/* Opacity follows camera pitch (AtmosphereDriver); hidden until it does. */}
        <div ref={dom.depth} className="wx-depth-tilt">
          <div
            className="wx-depth"
            style={{
              backgroundColor: atmos.haze,
              opacity: atmos.hazeAlpha,
              height: `${Math.round(atmos.hazeReach * 100)}%`,
            }}
          />
        </div>
        {layers.filter((cls) => WORLD_OVERLAYS.has(cls)).map((cls) => (
          <div key={cls} className={cls} />
        ))}
        {lightning && <div ref={dom.bolt} className="wx-bolt" />}
      </div>
    );
  }

  if (layers.length === 0) return null;

  return (
    <div data-weather={kind} data-still={still} data-mode={mode} className="wx-root pointer-events-none absolute inset-0 z-[460] overflow-hidden">
      {layers.map((cls) => (
        <div key={cls} className={cls} />
      ))}
    </div>
  );
}

export const WeatherFx = memo(WeatherFxInner);
