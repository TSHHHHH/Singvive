import { useState } from 'react';
import { useT } from '../i18n';
import { useClockFormat } from '../game/settings';
import { formatClock } from '../game/survival';
import { containerWeight, footprint } from '../game/inventory';
import { itemDef } from '../game/loot';
import { Icon } from '../icons/Icon';
import { itemIcon } from '../components/Inventory/itemIcon';
import { Dialogue, type Translate } from './Dialogue';
import { RouteMap } from './RouteMap';
import { actions, cast, chapters, sites, story, type Action } from './story';
import { advance, checkpoint, initial, resume, type Input, type Progress } from './progress';

const itemActions: Record<string, Action> = {
  water_bottle: 'drink', snacks: 'eat', pipe_wrench: 'equip', improvised_bandage: 'treat',
};

function Pack({ state, active, act, t }: {
  state: Progress; active?: Action; act: (input: Input) => void; t: Translate;
}) {
  return (
    <div className="my-3 rounded border border-white/15 p-3">
      <div className="mb-2 flex justify-between text-label">
        <span>{t(actions.bag)}</span>
        <span>{containerWeight(state.items, 'prologue').toFixed(1)} kg</span>
      </div>
      <div className="grid w-36 auto-rows-[2.5rem] grid-cols-3 gap-1">
        {Array.from({length: 9}, (_, i) => (
          <span key={i} className="rounded border border-white/10" style={{gridColumn: i % 3 + 1, gridRow: Math.floor(i / 3) + 1}} />
        ))}
        {state.items.map(item => {
          const def = itemDef(item.defId);
          const { w, h } = footprint(def, item.rotated);
          const enabled = !!active && itemActions[item.defId] === active;
          return (
            <button key={item.uid} disabled={!enabled}
              aria-label={enabled ? t(actions[active]) : def.name}
              onClick={() => active && act(active)}
              className="relative flex items-center justify-center rounded border border-signal bg-[#233536] text-signal disabled:border-white/20 disabled:text-white/60"
              style={{ gridColumn: (item.x + 1) + ' / span ' + w, gridRow: (item.y + 1) + ' / span ' + h }}>
              <Icon name={itemIcon(def)} size={26} />
              {item.stack > 1 && <span className="text-label">×{item.stack}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Vitals({ state, t }: { state: Progress; t: Translate }) {
  const meters = [
    [t('Hydration|水分'), state.hydration],
    [t('Food|饱食度'), state.food],
    [t('Energy|精力'), state.energy],
  ] as const;
  return (
    <div className="mt-2 flex max-w-lg gap-4 rounded bg-black/80 px-3 py-2 text-label">
      {meters.map(([name, value]) => (
        <div key={name} className="flex-1">
          {name} {value}
          <div className="mt-1 h-1 bg-white/20">
            <div className={value < 20 ? 'h-full bg-red-400' : 'h-full bg-teal-300'} style={{ width: value + '%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

const button = 'rounded-sm border border-white/25 bg-black/70 px-3 py-2 text-body hover:border-signal';

export default function Prologue({ onExit }: { onExit: () => void }) {
  const { locale } = useT();
  const clock = useClockFormat();
  const t: Translate = copy => copy.split('|')[locale === 'zh-Hans' ? 1 : 0] ?? copy;
  const [state, setState] = useState(resume);
  const [auto, setAuto] = useState(false);
  const [speed, setSpeed] = useState(24);
  const [panel, setPanel] = useState<'journal' | 'pack' | 'restart' | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const { done, chapter, step, site } = state;
  const script = story(done);
  const beat = script[chapter][step];
  const active = 'options' in beat ? beat.options[0] : undefined;
  const visible = !!active || done.length > 0;
  const injured = done.some(a => a === 'guard' || a === 'attack' || a === 'flee') && !done.includes('treat');

  function save(next: Progress) {
    try {
      localStorage.setItem(checkpoint, JSON.stringify(next.history));
      setUnsaved(false);
    } catch { setUnsaved(true); }
    setState(next);
  }
  function act(input: Input) {
    if (input === 'finish') {
      try { localStorage.removeItem(checkpoint); } catch { /* private storage */ }
      onExit();
      return;
    }
    save(advance(state, input));
  }
  function skip() {
    let next = state;
    while (!('options' in story(next.done)[next.chapter][next.step])) next = advance(next, 'next');
    save(next);
  }

  return (
    <main className="fixed inset-0 isolate overflow-y-auto bg-black text-white">
      <div className="fixed inset-0 -z-10">
        {chapter === 0
          ? <div className="h-full bg-[url('/prologue-flat.png')] bg-cover bg-center" />
          : <RouteMap site={site} t={t} located={done.includes('locate')} selected={active === 'walk'}
              choose={!panel && active === 'target' ? () => act('target') : undefined} />}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/60" />
      </div>
      <div inert={!!panel} className="pointer-events-none mx-auto flex min-h-full max-w-7xl flex-col justify-between gap-6 p-3 sm:p-6 [&>*]:pointer-events-auto">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-label uppercase text-signal">0{chapter + 1} / 06 · {t('Story tutorial|序章教学')}</div>
              <h1 className="text-title">{t(chapters[chapter])}</h1>
            </div>
            <nav className="flex flex-wrap gap-2">
              {done.includes('bag') && <button className={button} onClick={() => setPanel('pack')}><Icon name="action.stash" /> {t(actions.bag)}</button>}
              <button className={button} onClick={() => setPanel('journal')}>{t('History|记录')}</button>
              <button className={button} onClick={() => setPanel('restart')}>{t('Restart|重来')}</button>
              <button className={button} onClick={onExit}>{t('Menu|主菜单')}</button>
            </nav>
          </div>
          {unsaved && <div className="text-body text-red-300">{t('Checkpoint storage unavailable|无法保存进度')}</div>}
          {visible && <>
            <p className="mt-2 text-body">{formatClock((state.minutes + 0.001) / 60, clock)} · {t(sites[site].name)}</p>
            <Vitals state={state} t={t} />
            <div className="mt-1 flex flex-wrap gap-2 text-label">
              {done.includes('equip') && <span className="bg-black/80 p-2">{t('Equipped · Pipe wrench|已装备 · 管钳')}</span>}
              {chapter === 2 && <span className="bg-black/80 p-2 text-signal">{t('Noise · High|噪声 · 高')}</span>}
              {injured && <span className="bg-black/80 p-2 text-red-300">{t('Left arm · Bleeding|左臂 · 流血')}</span>}
              {done.includes('treat') && <span className="bg-black/80 p-2">{t('Left arm · Dressed|左臂 · 已包扎')}</span>}
            </div>
          </>}
        </header>
        {'options' in beat ? (
          <section key={state.history.length} className="mx-auto w-full max-w-lg rounded-sm border border-white/20 bg-[#091213]/95 p-4 shadow-2xl sm:p-5">
            <p className="mb-2 text-label uppercase text-signal">{t('Next step|下一步')}</p>
            <p className="text-read">{t(beat.prompt)}</p>
            {active && ['drink','eat','equip','tear','treat','share','help'].includes(active) &&
              <Pack state={state} active={active} act={act} t={t} />}
            {active === 'guard' && <div className="my-3 grid grid-cols-2 gap-4 text-body">
              <p className="col-span-2 text-label text-signal">{t('Scripted encounter · Guarded improves defence. Aggressive hits harder but exposes you.|剧情战斗 · 防守提高防御。猛攻伤害更高，但更容易受伤。')}</p>
              <div>{t('You|你')}<div className="h-1 w-4/5 bg-teal-300" /></div>
              <div>{t('Infected|感染者')}<div className="h-1 w-1/2 bg-red-400" /></div>
            </div>}
            {active === 'walk' && <div className="mt-2 text-body">{t(sites[site].name)} → {t(sites[site+1].name)} · −6 {t('energy|精力')}</div>}
            <div className="mt-4 flex flex-wrap gap-2">
              {beat.options.map(option => <button key={option} className="flex grow items-center justify-center gap-2 rounded-sm bg-signal px-4 py-3 text-read text-black hover:brightness-110" onClick={() => act(option)}>
                {option === 'bag' && <Icon name="action.stash" />}
                {option === 'craft' && <Icon name="action.craft" />}
                {t(actions[option])}{option === 'target' && ' · ' + t(sites[site+1].name)}
              </button>)}
            </div>
          </section>
        ) : <Dialogue key={state.history.length} line={beat} t={t} next={() => act('next')} skip={skip}
          auto={auto && !panel} toggleAuto={() => setAuto(!auto)} speed={speed}
          cycleSpeed={() => setSpeed(speed === 24 ? 12 : speed ? 0 : 24)} />}
      </div>
      {panel && <div className="fixed inset-0 z-10 grid place-items-center bg-black/80 p-4">
        <section role="dialog" aria-modal="true" className="max-h-full w-full max-w-lg overflow-y-auto rounded border border-white/20 bg-concrete-950 p-5">
          <div className="sticky top-0 mb-4 flex justify-end bg-concrete-950"><button className={button} onClick={() => setPanel(null)}>{t('Close|关闭')}</button></div>
          {panel === 'pack' && <Pack state={state} act={act} t={t} />}
          {panel === 'restart' && <>
            <p className="mb-4 text-read">{t('Replace this tutorial checkpoint and start again?|清除教学进度并重新开始？')}</p>
            <button className={button} onClick={() => {
              save(initial());
              setPanel(null);
            }}>{t('Restart prologue|重新开始序章')}</button>
          </>}
          {panel === 'journal' && script.flat().slice(0, state.history.length + 1).map((entry, i) =>
            'options' in entry ? <p key={i} className="my-2 text-body text-teal-300">{t(actions[state.history[i] as Action] ?? entry.prompt)}</p>
            : <p key={i} className="mb-3 whitespace-pre-line text-read">
              <span className="block text-label text-signal">{entry.portrait !== undefined ? t(cast[entry.portrait]) : t(entry.paper ?? 'Bishan|碧山')}</span>
              {t(entry.text)}
            </p>)}
        </section>
      </div>}
    </main>
  );
}
