import { useEffect, useMemo, useState } from 'react';
import {
  findRoutes,
  routeStationIds,
  type MrtRoute,
  type MrtStation,
} from '../game/mrt';
import { estimateTunnelWalk, formatDuration } from '../game/travel';
import { loadEffectsFor } from '../game/inventory';
import { sumTraitMod } from '../game/character';
import { useGame } from '../game/store';
import { isModalOpen } from './modalStack';
import { MrtLineLegend, MrtOverlay } from './MrtOverlay';
import { useMrtNetwork } from './useMrtNetwork';
import { MapView } from '../map/MapView';
import { useMapGL } from '../map/hooks';
import { SG_BOX } from '../map/mapStyle';
import { useT, type TVars } from '../i18n';

/**
 * Fills the map column: pick a destination on the rail map, choose among a
 * few fewest-stop routes, then descend into one crawl.
 */

function FitTo({
  from,
  to,
  route,
  previewOnly,
}: {
  previewOnly: boolean;
  from: MrtStation;
  to: MrtStation | null;
  route: MrtRoute | null;
}) {
  const map = useMapGL();
  useEffect(() => {
    // [lng, lat]; MapLibre zooms are Leaflet's minus one (512 px tiles).
    const pts: [number, number][] = [[from.lng, from.lat]];
    if (to) pts.push([to.lng, to.lat]);
    if (route) {
      for (const leg of route.legs) {
        pts.push([leg.from.lng, leg.from.lat]);
        for (const s of leg.stops) pts.push([s.lng, s.lat]);
      }
    }
    if (pts.length === 1) {
      map.jumpTo({ center: pts[0], zoom: 12 });
      return;
    }
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (const [x, y] of pts) {
      w = Math.min(w, x);
      e = Math.max(e, x);
      s = Math.min(s, y);
      n = Math.max(n, y);
    }
    const fit = () => {
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      if (!width || !height) return;
      // Station labels extend to the right. Leave room below for attribution.
      const padding = {
        top: Math.min(44, height / 5),
        bottom: Math.min(76, height / 3),
        left: Math.min(40, width / 6),
        right: Math.min(148, width * 0.45),
      };
      map.fitBounds([[w, s], [e, n]], {
        padding, maxZoom: previewOnly ? 16 : 14,
        ...(previewOnly && { duration: 0 }),
      });
    };
    fit();
    map.on('resize', fit);
    return () => { map.off('resize', fit); };
  }, [map, from, to, route, previewOnly]);
  return null;
}

/** Localized route chip — mirrors game `routeOptionLabel` without touching purity. */
function localizedRouteOptionLabel(
  route: MrtRoute,
  index: number,
  t: (key: string, vars?: TVars) => string,
): string {
  const stops =
    route.stops === 1 ? t('ui.mrt.stopsOne') : t('ui.mrt.stopsMany', { n: route.stops });
  if (index === 0) return t('ui.mrt.fewestStops', { stops });
  if (route.changes === 0 && route.legs[0]) {
    return t('ui.mrt.viaLine', { line: route.legs[0].line.name, n: route.stops });
  }
  const via = route.legs.map((l) => l.line.code).join('→');
  return route.changes === 1
    ? t('ui.mrt.viaCodes', { codes: via, n: route.stops, changes: route.changes })
    : t('ui.mrt.viaCodesPlural', { codes: via, n: route.stops, changes: route.changes });
}

interface Props {
  fromStationId: string;
  /** Optional preselected destination (e.g. adjacent station card). */
  initialToStationId?: string | null;
  previewOnly?: boolean;
  onClose: () => void;
  onConfirm: (stationIds: string[]) => void;
}

export function MrtRoutePlanner({
  fromStationId,
  initialToStationId = null,
  previewOnly = false,
  onClose,
  onConfirm,
}: Props) {
  const { t } = useT();
  const network = useMrtNetwork(true);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isModalOpen()) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onClose]);
  const net = useMemo(() => {
    if (!previewOnly || !network) return network;
    const stations = network.stations.filter(s => s.id === fromStationId || s.id === initialToStationId);
    const codes = new Set(stations.flatMap(s => s.codes));
    const lines = network.lines.map(l => ({ ...l, stations: l.stations.filter(code => codes.has(code)) }))
      .filter(l => l.stations.length === 2);
    return { ...network, stations, lines };
  }, [network, previewOnly, fromStationId, initialToStationId]);
  const character = useGame((s) => s.character);
  const items = useGame((s) => s.items);
  const equipment = useGame((s) => s.equipment);
  const energy = useGame((s) => s.meters.energy);
  const hour = useGame((s) => s.hour);

  const from = net?.byId.get(fromStationId) ?? null;

  const [toId, setToId] = useState<string | null>(initialToStationId);
  const [routeIdx, setRouteIdx] = useState(0);

  useEffect(() => {
    setToId(initialToStationId);
    setRouteIdx(0);
  }, [initialToStationId]);

  const routes = useMemo(() => {
    if (!net || !from || !toId || toId === from.id) return [];
    return findRoutes(net, from.id, toId, previewOnly ? 1 : 3);
  }, [net, from, toId, previewOnly]);

  const route = routes[routeIdx] ?? routes[0] ?? null;
  const routeIds = route && from ? routeStationIds(route, from.id) : from ? [from.id] : [];

  const walkHint = useMemo(() => {
    if (!route || !character) return null;
    const load = loadEffectsFor(
      items,
      character.attributes,
      equipment,
      sumTraitMod(character.traitIds, 'carryCapacityMod'),
    );
    return estimateTunnelWalk(
      route.meters,
      character.attributes,
      energy,
      hour,
      1,
      load.tunnelTravelMult,
    );
  }, [route, character, items, equipment, energy, hour]);

  if (!net || !from) {
    return (
      <div className="flex h-full w-full min-h-0 flex-col items-center justify-center bg-concrete-950 p-4">
        <div className="rounded border border-white/15 bg-concrete-900 p-4 text-read text-white/70">
          {t('ui.mrt.loading')}
          <button type="button" className="mt-3 block text-signal" onClick={onClose}>
            {t('ui.mrt.cancel')}
          </button>
        </div>
      </div>
    );
  }

  const to = toId ? (net.byId.get(toId) ?? null) : null;
  const reachable = !!route;
  const energyLow = energy < 5;

  return (
    <div className="flex h-full w-full min-h-0 min-w-0 flex-col overflow-hidden bg-concrete-950">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-concrete-600 bg-concrete-900 px-3 py-2.5">
        <div className="min-w-0">
          <div className="text-plate uppercase text-signal">{t('ui.mrt.title')}</div>
          <div className="truncate text-body text-concrete-200">
            {t('ui.mrt.from', { name: from.name })}
            {to ? t('ui.mrt.to', { name: to.name }) : t('ui.mrt.tapStation')}
          </div>
        </div>
        {!previewOnly && (
          <button type="button" onClick={onClose}
            className="shrink-0 rounded border border-white/15 px-3 py-1.5 text-body text-signal hover:bg-white/5">
            {t('ui.mrt.backToMap')}
          </button>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        <MapView
          center={from}
          zoom={11}
          className="h-full w-full"
          style={{ background: '#08080a' }}
          bounds={SG_BOX}
        >
          <FitTo from={from} to={to} route={route} previewOnly={previewOnly} />
          <MrtOverlay
            net={net}
            routeIds={routeIds}
            fromStationId={from.id}
            toStationId={toId}
            labelZoom={12}
            onStationClick={previewOnly ? undefined : (s) => {
              if (s.id === from.id) return;
              setToId(s.id);
              setRouteIdx(0);
            }}
          />
        </MapView>

        {!previewOnly && <div className="pointer-events-none absolute right-2 top-2 z-[500]">
          <MrtLineLegend
            net={net}
            extra={
              <div className="mt-1 flex items-center gap-1.5 border-t border-white/10 pt-1 text-white/55">
                <span className="inline-block h-0.5 w-4 shrink-0 bg-[#e8c547]" aria-hidden />
                <span>{t('ui.mrt.goldPlanned')}</span>
              </div>
            }
          />
        </div>}
      </div>

      {previewOnly ? (
        <footer className="max-h-[50%] shrink-0 overflow-y-auto border-t border-concrete-600 bg-concrete-900 p-3">
          <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              {route && <div className="mb-1 flex items-center gap-2 text-label text-signal">
                <span className="h-0.5 w-5 bg-[#e8c547]" aria-hidden />
                {route.legs[0]?.line.name} · {route.meters} m
              </div>}
              <p className="text-read text-concrete-200">{t('ui.prologue.blocked')}</p>
            </div>
            <button type="button" onClick={onClose}
              className="shrink-0 rounded bg-signal px-5 py-2.5 text-read text-concrete-950 hover:bg-white">
              {t('ui.mrt.backToMap')}
            </button>
          </div>
        </footer>
      ) : (
        <div className="max-h-[55%] shrink-0 overflow-y-auto border-t border-concrete-600 bg-concrete-900 p-3">
          {to && !reachable && (
            <p className="mb-2 text-body text-hiss">{t('ui.mrt.noPath', { name: to.name })}</p>
          )}
          {routes.length > 0 && (
            <div className="mb-2 flex flex-col gap-1.5">
              {routes.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setRouteIdx(i)}
                  className={`rounded border px-2 py-1.5 text-left text-body transition ${
                    routeIdx === i || (!routes[routeIdx] && i === 0)
                      ? 'border-signal/50 bg-signal/10 text-signal'
                      : 'border-white/10 text-white/70 hover:bg-white/5'
                  }`}
                >
                  {localizedRouteOptionLabel(r, i, t)}
                  <span className="mt-0.5 block text-micro text-white/40">
                    {r.meters} m
                    {r.changes > 0
                      ? r.changes === 1
                        ? t('ui.mrt.changes', { n: r.changes })
                        : t('ui.mrt.changesPlural', { n: r.changes })
                      : t('ui.mrt.noChanges')}
                    {i === routeIdx && walkHint ? ` · ~${formatDuration(walkHint.travelMin)}` : ''}
                  </span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={!route || energyLow}
            onClick={() => route && from && onConfirm(routeStationIds(route, from.id))}
            className="w-full rounded bg-signal/90 py-2.5 text-read font-bold text-black hover:bg-signal disabled:opacity-30"
          >
            {energyLow
              ? t('ui.mrt.tooSpent')
              : route
                ? route.stops === 1
                  ? t('ui.mrt.enterTunnels', { n: route.stops })
                  : t('ui.mrt.enterTunnelsPlural', { n: route.stops })
                : t('ui.mrt.pickDestination')}
          </button>
          <p className="mt-1.5 text-center text-micro text-concrete-400">{t('ui.mrt.crawlHint')}</p>
        </div>
      )}
    </div>
  );
}
