import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useGame } from '../game/store';
import { countOf } from '../game/crafting';
import { NEIGHBOUR, type Prologue } from '../game/prologue';
import { modalStack } from '../components/modalStack';
import { useT } from '../i18n';
import { Dialogue } from './Dialogue';
import { cast, chapters, story } from './story';
import { GuideSpotlight } from '../guide/GuideSpotlight';
import type { LessonHud } from './hud';
import './guide.css';

function StoryModal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    modalStack.push('prologue');
    dialog.showModal();
    return () => {
      dialog.close();
      modalStack.splice(modalStack.lastIndexOf('prologue'), 1);
    };
  }, []);
  return (
    <dialog ref={ref} onCancel={e => e.preventDefault()}
      className="m-0 h-full max-h-full w-full max-w-full overflow-y-auto bg-transparent text-concrete-50 backdrop:bg-concrete-950/50">
      <div className="grid min-h-full grid-rows-[1fr_auto_1fr] gap-4 p-4 sm:p-8">
        {children}
      </div>
    </dialog>
  );
}

const button = 'rounded-sm border border-concrete-600 bg-concrete-900 px-3 py-2 text-body text-signal hover:border-signal';

interface Props {
  progress: Prologue;
  selectedId: string | null;
  suspended: boolean;
  onFocus: (id: string) => void;
  onMap: () => void;
  hud: LessonHud;
  explain: () => void;
  phone: boolean;
  mobileView: string;
  panel: string | null;
  sheet: boolean;
}

export function StoryGuide({ progress, suspended, onFocus, onMap, selectedId, hud, explain, phone, mobileView, panel, sheet }: Props) {
  const { t } = useT();
  const [journal, setJournal] = useState(false);
  const [speed, setSpeed] = useState(24);
  const [auto, setAuto] = useState(false);
  const inBlock = useGame(s => !!s.hdb);
  const room = useGame(s => s.hdbSelUnit);
  const busy = useGame(s => !!(s.travelAnim || s.pendingEvent || s.tunnel || s.shownRoll || s.ghostOffer))
    || (inBlock && (!progress.downstairs || progress.learned.leaveBlock));
  const encounter = useGame(s => !s.combat ? null : s.combat.awaitingStance ? 'choice' : s.combat.over ? 'over' : 'fighting');
  const search = useGame(s => !s.pendingSearch ? null :
    s.pendingSearch.slots.some(slot => slot.state === 'fogged' || slot.state === 'searching') ? 'looking' : 'take');
  const items = useGame(s => s.items);
  const here = useGame(s => s.currentPositionId);
  const script = story(progress);
  const beats = script.flat();
  const { cursor, learned } = progress;
  const beat = beats[cursor];
  const task = beat && 'lesson' in beat ? beat : undefined;
  const complete = task && learned[task.lesson];
  const chapter = script.findIndex((_, i) => script.slice(0, i + 1).flat().length > cursor);
  const game = useGame.getState();
  const next = () => game.storyNext(cursor);
  const paused = suspended || busy || !!encounter || !!search;
  useEffect(() => {
    if (complete && !paused) useGame.getState().storyNext(cursor);
  }, [complete, paused, cursor]);

  if (suspended || busy) return null;
  const heading = t(chapters[chapter] ?? chapters[5]);
  const controls = <>
    <button className={button} onClick={() => setJournal(!journal)}>{journal ? t('ui.prologue.back') : t('ui.prologue.history')}</button>
    <button className={button} onClick={game.resetToMenu}>{t('ui.prologue.exit')}</button>
  </>;
  if (cursor > beats.length && !journal) {
    return paused ? null : <aside className="flex items-center justify-end gap-2 border-b border-white/15 bg-concrete-950 p-1">
      <span className="mr-auto px-2 text-label text-signal">{t('ui.prologue.unranked')}</span>
      {controls}
    </aside>;
  }

  function point(target: string, text: string, action?: ReactNode, blocking = false) {
    return <GuideSpotlight target={target} title={heading} text={text} blocking={blocking}
      moving={target.startsWith('[data-site')} action={action}
      controls={!paused && <details className="relative">
        <summary className="cursor-pointer list-none px-2 text-read text-white/70" aria-label={t('ui.prologue.options')}>•••</summary>
        <div className="absolute right-0 top-full z-10 flex whitespace-nowrap bg-black p-1">{controls}</div>
      </details>} />;
  }

  if (search) return search === 'looking'
    ? point('[data-guide="searching"]', t('ui.prologue.searching'))
    : point('[data-guide="take"]', t('ui.prologue.take'));
  if (encounter === 'choice') return point('[data-guide="encounter"]', t('ui.prologue.choose'));
  if (encounter === 'over') return point('[data-guide="continueFight"]', t('ui.prologue.afterFight'));
  if (encounter) return null;

  if (task && task.lesson !== 'rahim' && !journal) {
    const { site, lesson } = task;
    const name = site ? game.locations[site]?.name : '';
    const goMap = () => point(phone ? '[data-guide="map"]' : '[data-guide="closePanel"]',
      t('ui.prologue.backMap'), <button className={button} onClick={onMap}>{t('ui.phone.map')}</button>);
    if (!hud.here) {
      return point(hud.vitals ? '[data-guide="vitals"]' : '.hud-strip-clock, [data-guide="clock"]',
        t(hud.vitals ? 'ui.prologue.readVitals' : 'ui.prologue.readClock'),
        <button className="mt-3 w-full rounded bg-signal px-3 py-2 text-read text-black" onClick={explain}>
          {t(hud.vitals ? 'ui.prologue.findWater' : 'ui.prologue.checkStatus')}
        </button>, true);
    }
    const supply = lesson === 'drink' ? 'water_bottle' : lesson === 'eat' ? 'snacks' : lesson === 'equip' ? 'pipe_wrench' : null;
    if (supply && countOf(items, supply)) {
      if (phone && panel !== 'inventory') return point('[data-guide="inventory"]', t('ui.prologue.openPack', { name: t('ui.phone.stash') }));
      return point('[data-item="' + supply + '"]', t(`${task.prompt}${phone ? 'Phone' : 'Desktop'}`));
    }
    if (inBlock) {
      if (panel || (phone && mobileView !== 'map')) return goMap();
      if (lesson === 'equip') return room === NEIGHBOUR
        ? point('[data-guide="breach"]', t('ui.prologue.pushDoor'))
        : point('[data-room="' + NEIGHBOUR + '"]', t('ui.prologue.selectRoom'));
      if (lesson === 'heat') return point('[data-guide="landingHeat"]', t(task.prompt),
        <button className={button + ' mt-2'} onClick={() => game.storyLearn('heat')}>{t('ui.prologue.stairs')}</button>, true);
      if (lesson === 'descend') return point('[data-guide="groundNumber"]', t(task.prompt));
      if (lesson === 'leaveBlock') return point('[data-guide="leaveBlock"]', t(task.prompt));
    }
    if (lesson === 'craft' && countOf(items, 'cloth_rags') >= 2) {
      if (panel !== 'craft') return point('[data-guide="craft"]', t(task.prompt));
      return point('[data-recipe="bandages"][aria-expanded="false"], [data-craft="bandages"]', t('ui.prologue.makeDressing'));
    }
    if (lesson === 'treat') {
      if (phone && (panel || mobileView !== 'hub')) return point('[data-guide="status"]', t('ui.prologue.body'));
      if (panel) return goMap();
      return point('[data-care="leftArm"][data-supply="improvised_bandage"]', t(task.prompt));
    }
    if (lesson === 'locate') {
      if (panel === 'objective') return point('[data-guide="locate"]', t(task.prompt));
      if (phone && mobileView !== 'hub') return point('[data-guide="status"]', t('ui.prologue.statusObjectives'));
      return point('[data-guide="objective"]', t('ui.prologue.openObjective'));
    }
    if (panel || (phone && mobileView !== 'map')) return goMap();
    if (site && site !== here) {
      if (selectedId === site) return point('[data-guide="travel"]', t('ui.prologue.confirmTravel', { name }));
      return point('[data-site="' + site + '"]', t('ui.prologue.pickSite', { name }),
        <button className={button + ' mt-2'} onClick={() => onFocus(site)}>{t('ui.prologue.focus')}</button>);
    }
    if (lesson === 'planner') return phone && !sheet
      ? point('[data-guide="here"]', t('ui.prologue.openStation'))
      : point('[data-guide="planner"]', t(task.prompt));
    return point('[data-guide="search"]:enabled', t(supply || lesson === 'craft' ? 'ui.prologue.recover' : task.prompt));
  }
  return (
    <StoryModal>
      <div className="flex flex-wrap items-center justify-between gap-2 self-start">
        <div className="text-label uppercase text-signal">{hud.opening ? null : heading}</div>
        <details className="relative">
          <summary className="cursor-pointer list-none rounded border border-concrete-600 bg-concrete-900 px-3 py-1 text-concrete-200" aria-label={t('ui.prologue.options')}>•••</summary>
          <div className="absolute right-0 z-10 mt-1 flex gap-1 whitespace-nowrap">{controls}</div>
        </details>
      </div>
      {journal ? (
        <section className="mx-auto w-full max-w-xl bg-concrete-950 p-5">
          {beats.slice(0, cursor + 1).map((entry, i) =>
            'lesson' in entry ? <p key={i} className="my-2 text-body text-signal">{t(entry.prompt)}</p>
              : <p key={i} className="mb-3 whitespace-pre-line text-read">
                <span className="block text-label text-signal">{entry.portrait !== undefined ? t(cast[entry.portrait]) : t(entry.paper ?? 'ui.prologue.bishan')}</span>
                {t(entry.text)}
              </p>)}
        </section>
      ) : !beat ? (
        <section className="mx-auto flex max-w-md flex-col gap-4 bg-concrete-950 p-6">
          <h2 className="text-title">{t('ui.prologue.complete')}</h2>
          <p className="text-read">{t('ui.prologue.unchanged')}</p>
          <button className={button} onClick={next}>{t('ui.prologue.keepPlaying')}</button>
          <button className={button} onClick={game.abandonRun}>{t('ui.prologue.menu')}</button>
        </section>
      ) : 'lesson' in beat ? (
        <section className="mx-auto flex max-w-md flex-col gap-3 bg-concrete-950 p-6">
          <p className="text-read">{t(beat.prompt)}</p>
          {countOf(items, 'water_bottle') > 0 && <button className={button} onClick={() => game.storyGift('share')}>{t('ui.prologue.share')}</button>}
          {countOf(items, 'improvised_bandage') > 0 && <button className={button} onClick={() => game.storyGift('help')}>{t('ui.prologue.help')}</button>}
          <button className={button} onClick={() => game.storyGift('leave')}>{t('ui.prologue.hurry')}</button>
        </section>
      ) : (
        <Dialogue key={cursor} line={beat} t={t} next={next}
          skip={() => {
            for (let i = cursor; i < beats.length && !('lesson' in beats[i]); i++) game.storyNext(i);
          }}
          auto={auto} toggleAuto={() => setAuto(!auto)} speed={speed}
          cycleSpeed={() => setSpeed(speed === 24 ? 12 : speed ? 0 : 24)} />
      )}
    </StoryModal>
  );
}
