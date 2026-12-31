import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGame } from '../../game/store';
import { timeOfDay } from '../../game/weather';
import { FACTION_CONFIG } from '../../game/factions';
import { serviceLabel } from '../factionServices';
import type { FactionId, PoiCategory, WeatherKind } from '../../game/types';
import { useT } from '../../i18n';
import type { Station } from './geometry';
import type { mountSettlement } from './settlementView';
import './settlement.css';

type Tab = Station | 'standing' | 'site';
const controls = [
  ['left', '↶', -0.45, 1],
  ['farther', '−', 0, 0.85],
  ['reset', '⌂', 0, 0],
  ['closer', '+', 0, 1 / 0.85],
  ['right', '↷', 0.45, 1],
] as const;

export function Settlement({
  siteId,
  faction,
  category,
  header,
  jobs,
  standing,
  extras,
  inset,
  desk,
  weather,
}: {
  siteId: string;
  faction: NonNullable<FactionId>;
  category: PoiCategory;
  weather: WeatherKind;
  header: ReactNode;
  jobs: ReactNode;
  standing: ReactNode;
  extras: ReactNode;
  inset?: { top: number; left: number; right: number; bottom: number };
  desk: (service: Exclude<Station, 'jobs'>) => ReactNode;
}) {
  const { t } = useT();
  const stations: Station[] = [...FACTION_CONFIG[faction].services, 'jobs', 'stash'];
  const band = useGame((s) => timeOfDay(s.hour));
  const [tab, setTab] = useState<Tab | null>(null);
  const [failed, setFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<ReturnType<typeof mountSettlement> | null>(null);
  const active = tab === 'site' || tab === 'standing' ? null : tab;
  const selection = useRef<Station | null>(null);
  useEffect(() => {
    if (failed) return;
    let gone = false;
    const fallback = () => {
      if (!gone) setFailed(true);
    };
    void import('./settlementView')
      .then(({ mountSettlement }) => {
        if (gone || !host.current) return;
        view.current = mountSettlement(
          host.current,
          band,
          weather,
          category,
          faction,
          siteId,
          setTab,
          fallback,
        );
        view.current.highlight(selection.current);
      })
      .catch(fallback);
    return () => {
      gone = true;
      view.current?.dispose();
      view.current = null;
    };
  }, [band, failed, weather, category, faction, siteId]);
  useEffect(() => {
    selection.current = active;
    view.current?.highlight(active);
  }, [active]);
  const labels: Record<Tab, string> = {
    feed: t('ui.location.desk.feed'),
    trade: serviceLabel(t, 'trade', faction),
    aid: t('ui.location.desk.aid'),
    escort: t('ui.location.desk.escort'),
    intel: t('ui.location.desk.intel'),
    rest: t('ui.location.desk.rest'),
    jobs: t('ui.place.board'),
    stash: t('ui.location.desk.stash'),
    standing: t('ui.place.standing'),
    site: t('ui.place.site'),
  };
  const tabs: Tab[] = [...stations, 'standing'];
  if (extras) tabs.push('site');
  return (
    <div className="absolute inset-0 bg-black/60">
      <div
        data-faction-window=""
        className="settlement absolute inset-0 flex flex-col overflow-hidden border border-concrete-600 bg-concrete-950 text-concrete-50"
        style={inset}
      >
        {header}
        <div className="settlement-body flex min-h-0 flex-1">
          <div className="relative min-h-0 min-w-0 flex-1">
            {failed ? (
              <p className="p-5 text-body">{t('ui.place.noScene')}</p>
            ) : (
              <>
                <div ref={host} className="settlement-model absolute inset-0 bottom-11 overflow-hidden">
                  {stations.map((id, i) => (
                    <button
                      key={id}
                      className="settlement-pin rounded border border-concrete-200 bg-concrete-950/95 text-label text-signal hover:bg-signal hover:text-black aria-pressed:bg-signal aria-pressed:text-black"
                      data-pin={id}
                      aria-label={labels[id]}
                      title={labels[id]}
                      aria-pressed={id === tab}
                      onClick={() => setTab(id)}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <div className="absolute inset-x-0 bottom-1 flex items-center justify-center gap-1">
                  <span className="settlement-hint mr-3 text-micro text-concrete-200">
                    {t('ui.place.settlementView')}
                  </span>
                  {controls.map(([key, icon, turn, scale]) => (
                    <button
                      key={key}
                      aria-label={t('ui.place.' + key)}
                      title={t('ui.place.' + key)}
                      className="h-9 w-10 rounded border border-white/20 bg-black/30 text-plate hover:bg-white/10"
                      onClick={() => view.current?.adjust(turn, scale)}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          {tab && (
            <aside
              key={tab}
              className="settlement-detail overflow-y-auto overscroll-contain border-white/10 bg-concrete-900 p-3"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-plate">{labels[tab]}</h2>
                <button
                  className="h-9 w-9 rounded border border-white/20 text-body"
                  aria-label={t('ui.common.close')}
                  onClick={() => setTab(null)}
                >
                  ✕
                </button>
              </div>
              {tab === 'standing'
                ? standing
                : tab === 'site'
                  ? extras
                  : tab === 'jobs'
                    ? jobs
                    : desk(tab)}
            </aside>
          )}
        </div>
        <div className="settlement-tabs grid gap-1 border-t border-white/10 p-2">
          {tabs.map((id, i) => (
            <button
              key={id}
              aria-pressed={id === tab}
              onClick={() => setTab(id === tab ? null : id)}
              className="rounded border border-white/15 px-1 py-2 text-body hover:bg-white/10 aria-pressed:bg-signal aria-pressed:text-black"
            >
              {i < stations.length && <span className="mr-1 text-label opacity-75">{i + 1}</span>}
              {labels[id]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
