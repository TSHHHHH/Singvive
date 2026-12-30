import { useEffect, useRef } from 'react';
import { MapView } from '../map/MapView';
import { useMapGL } from '../map/hooks';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { sites } from './story';
import type { Translate } from './Dialogue';

const braddell = { name: 'Braddell MRT|布莱德地铁站', lat: 1.3403, lng: 103.84692 };

function Track({ here, target }: { here: typeof braddell; target?: typeof braddell }) {
  const map = useMapGL();
  const reduce = useReducedMotion();
  const marker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    map.easeTo({ center: [here.lng, here.lat], duration: reduce ? 0 : 650 });
    const draw = () => {
      if (!marker.current || !target) return;
      const point = map.project([target.lng, target.lat]);
      marker.current.style.left = point.x + 'px';
      marker.current.style.top = point.y + 'px';
    };
    draw();
    map.on('move', draw);
    map.on('resize', draw);
    return () => {
      map.off('move', draw);
      map.off('resize', draw);
    };
  }, [map, here, target, reduce]);
  return target && <div ref={marker} className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black bg-signal" />;
}

export function RouteMap({ site, choose, selected, located, t }: {
  site: number; choose?: () => void; selected: boolean; located: boolean; t: Translate;
}) {
  const here = located ? braddell : sites[site];
  const target = choose || selected ? sites[site + 1] : undefined;
  return (
    <div className="absolute inset-0 overflow-hidden bg-concrete-950">
      <MapView className="absolute inset-0" center={here} zoom={15.6} interactive={false}>
        <Track here={here} target={target} />
      </MapView>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,transparent_60px,rgba(4,10,12,.55)_125px,rgba(4,10,12,.94)_370px)]" />
      <div className="absolute left-1/2 top-1/2 flex h-64 w-64 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-dashed border-white/40">
        <span className={'h-4 w-4 rounded-full border-2 border-white ' + (located ? 'bg-signal' : 'bg-teal-400')} />
        <span className="absolute top-[55%] rounded bg-black/80 px-3 py-1 text-label">{t(here.name)}</span>
        {target && <button disabled={!choose} onClick={choose} className="absolute top-3 rounded border border-signal bg-black/90 px-3 py-2 text-body text-signal">
          {t(target.name)} {selected ? '✓' : '›'}
        </button>}
      </div>
    </div>
  );
}
