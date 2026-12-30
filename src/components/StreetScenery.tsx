import { useEffect, useRef } from 'react';
import type { MapSourceDataEvent } from 'maplibre-gl';
import type { Poi } from '../game/types';
import { useMapGL } from '../map/hooks';
import { installOverlay, setData } from '../map/layers';
import { BASEMAP } from '../map/mapStyle';
import { sampleMotion, type RangeMotion } from '../map/rangeMotion';
import { streetAnchors, streetGeometry, streetScenes } from '../map/streetScenery';

const SOURCE = 'street-scenery';
const MIN_ZOOM = 16.5;

interface Props {
  home: { lat: number; lng: number };
  radius: RangeMotion;
  looks: readonly { poi: Poi }[];
  view3d: boolean;
}

/** Non-interactive ground detail beneath fog, routes and badges. */
export function StreetScenery({ home, radius, looks, view3d }: Props) {
  const map = useMapGL();
  const latest = useRef({ home, looks });
  const refresh = useRef<(() => void) | null>(null);

  useEffect(() => {
    const layer = { id: SOURCE, source: SOURCE, minzoom: MIN_ZOOM };
    const remove = installOverlay(map, 'terrain', { [SOURCE]: 'geojson' }, [
      view3d ? {
        ...layer, type: 'fill-extrusion',
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-height': ['get', 'top'],
        },
      } : {
        ...layer, type: 'fill',
        paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.94 },
      },
    ]);
    let anchors: ReturnType<typeof streetAnchors> = [];
    let signature = '';
    let dirty = true;
    let timer: number | undefined;
    const draw = () => {
      if (map.getZoom() < MIN_ZOOM) return;
      const { home: centre, looks: visible } = latest.current;
      const bounds = map.getBounds();
      const scenes = streetScenes(anchors, visible.map(l => l.poi), centre, radius.value,
        p => bounds.contains([p.lng, p.lat]));
      const next = scenes.map(s => s.key + s.kind).join('|');
      if (next === signature) return;
      signature = next;
      setData(map, SOURCE, streetGeometry(scenes));
    };
    // Only tile arrivals invalidate the road index. Movement reuses it.
    const update = () => {
      if (map.getZoom() < MIN_ZOOM) {
        dirty = true;
        return;
      }
      if (dirty && map.getSource(BASEMAP.source)) {
        const sourceLayer = BASEMAP.source === 'protomaps' ? 'roads' : 'transportation';
        anchors = streetAnchors(map.querySourceFeatures(BASEMAP.source, { sourceLayer }));
        dirty = false;
      }
      draw();
    };
    const loaded = (e: MapSourceDataEvent) => {
      if (e.sourceId !== BASEMAP.source || e.sourceDataType !== 'content') return;
      dirty = true;
      if (timer !== undefined || map.getZoom() < MIN_ZOOM) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        update();
      }, 180);
    };
    refresh.current = draw;
    map.on('sourcedata', loaded);
    map.on('moveend', update);
    const stop = sampleMotion(radius, 150, draw);
    update();
    return () => {
      refresh.current = null;
      stop();
      window.clearTimeout(timer);
      map.off('sourcedata', loaded);
      map.off('moveend', update);
      remove();
    };
  }, [map, radius, view3d]);

  useEffect(() => {
    latest.current = { home, looks };
    refresh.current?.();
  }, [home, looks]);
  return null;
}
