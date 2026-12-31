import { useEffect, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { cast, type Line } from './story';

const control = 'rounded-sm border border-concrete-600 bg-concrete-900 px-3 py-2 text-body text-concrete-200 hover:border-signal hover:text-signal aria-pressed:bg-signal aria-pressed:text-concrete-950';

export type Translate = (copy: string) => string;

export function Dialogue({ line, t, next, skip, auto, toggleAuto, speed, cycleSpeed }: {
  line: Line; t: Translate; next: () => void; skip: () => void;
  auto: boolean; toggleAuto: () => void; speed: number; cycleSpeed: () => void;
}) {
  const reduce = useReducedMotion();
  const { portrait, paper, memory } = line;
  const isKor = portrait === 2 || portrait === 3;
  const copy = t(line.text);
  const [length, setLength] = useState(0);
  const complete = reduce || !speed || !!paper || length >= copy.length;
  useEffect(() => {
    if (complete) return;
    const timer = window.setInterval(() => setLength(n => n + 1), speed);
    return () => window.clearInterval(timer);
  }, [complete, speed]);
  useEffect(() => {
    if (!auto || !complete || paper) return;
    const timer = window.setTimeout(next, 1400 + copy.length * 42);
    return () => window.clearTimeout(timer);
  }, [auto, complete, paper, next, copy]);
  return (
    <div className="mx-auto w-full max-w-3xl">
      <button
        className={paper
          ? 'mx-auto block w-full max-w-md rotate-[-1deg] bg-concrete-50 p-6 text-left text-concrete-950 shadow-signage'
          : 'flex w-full items-center overflow-hidden rounded-sm bg-concrete-900 text-left text-concrete-50 shadow-signage'}
        onClick={() => complete ? next() : setLength(copy.length)}
      >
        {portrait !== undefined && (
          <span className="aspect-square w-1/3 max-w-52 shrink-0 border-r border-concrete-600 bg-cover"
            aria-hidden
            style={{
              backgroundImage: isKor ? 'url(/prologue-kor.png)' : 'url(/prologue-cast.png)',
              backgroundSize: isKor ? '200% 100%' : '400% 200%',
              backgroundPosition: isKor
                ? (portrait === 2 ? 'left center' : 'right center')
                : (portrait % 4) * 100 / 3 + '% ' + Math.floor(portrait / 4) * 100 + '%',
              filter: memory ? 'sepia(.45)' : undefined,
            }} />
        )}
        <span className={paper ? 'block' : 'block flex-1 p-4 sm:p-6'}>
          <span className={'mb-3 block text-plate uppercase ' + (paper ? 'border-b border-concrete-400 pb-2' : 'border-b border-concrete-600 pb-2 text-signal')}>
            {paper ? t(paper) : portrait === undefined ? t('ui.prologue.bishan') : t(cast[portrait])}
            {memory && t('ui.prologue.memory')}
          </span>
          <span className={'relative block whitespace-pre-line text-read ' + (paper ? 'italic' : '')}>
            <span className="invisible" aria-hidden>{copy}</span>
            <span className="absolute inset-0" aria-label={copy}>{complete ? copy : copy.slice(0, length)}</span>
          </span>
          <span className={'mt-4 block text-right text-label ' + (paper ? 'text-concrete-600' : 'text-concrete-200')}>
            {complete ? t('ui.prologue.next') : t('ui.prologue.reveal')}
          </span>
        </span>
      </button>
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <button className={control} onClick={toggleAuto} aria-pressed={auto}>
          {auto ? t('ui.prologue.pause') : t('ui.prologue.auto')}
        </button>
        {!reduce && <button className={control} onClick={cycleSpeed}>
          {speed === 24 ? t('ui.prologue.normal') : speed ? t('ui.prologue.fast') : t('ui.prologue.instant')}
        </button>}
        <button className={control} onClick={skip}>
          {t('ui.prologue.skip')}
        </button>
      </div>
    </div>
  );
}
