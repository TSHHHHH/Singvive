import { useEffect, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { cast, type Line } from './story';

export type Translate = (copy: string) => string;

export function Dialogue({ line, t, next, skip, auto, toggleAuto, speed, cycleSpeed }: {
  line: Line; t: Translate; next: () => void; skip: () => void;
  auto: boolean; toggleAuto: () => void; speed: number; cycleSpeed: () => void;
}) {
  const reduce = useReducedMotion();
  const { portrait, paper, memory } = line;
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
          ? 'mx-auto block w-full max-w-md rotate-[-1deg] bg-[#e3d7b9] p-6 text-left text-stone-900 shadow-2xl'
          : 'flex w-full items-end overflow-hidden rounded-sm border border-white/20 bg-[#091213]/95 text-left shadow-2xl'}
        onClick={() => complete ? next() : setLength(copy.length)}
      >
        {portrait !== undefined && (
          <span className="aspect-square w-1/3 max-w-52 shrink-0 self-center bg-cover"
            aria-hidden
            style={{
              backgroundImage: 'url(/prologue-cast.png)',
              backgroundSize: '400% 200%',
              backgroundPosition: (portrait % 4) * 100 / 3 + '% ' + Math.floor(portrait / 4) * 100 + '%',
              filter: memory ? 'sepia(.45)' : undefined,
            }} />
        )}
        <span className={paper ? 'block' : 'block flex-1 p-4 sm:p-6'}>
          <span className={'mb-3 block text-plate uppercase ' + (paper ? 'border-b border-black/30 pb-2' : 'text-signal')}>
            {paper ? t(paper) : portrait === undefined ? t('Bishan|碧山') : t(cast[portrait])}
            {memory && t('  /  Three nights ago|  /  三晚前')}
          </span>
          <span className={'relative block whitespace-pre-line text-read ' + (paper ? 'italic' : '')}>
            <span className="invisible" aria-hidden>{copy}</span>
            <span className="absolute inset-0" aria-label={copy}>{complete ? copy : copy.slice(0, length)}</span>
          </span>
          <span className="mt-4 block text-right text-label opacity-75">
            {complete ? t('Continue ▾|继续 ▾') : t('Reveal text|显示全文')}
          </span>
        </span>
      </button>
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <button className="rounded bg-black/80 px-3 py-2 text-body" onClick={toggleAuto} aria-pressed={auto}>
          {auto ? t('Pause auto|暂停自动播放') : t('Auto|自动播放')}
        </button>
        {!reduce && <button className="rounded bg-black/80 px-3 py-2 text-body" onClick={cycleSpeed}>
          {speed === 24 ? t('Text · 1×|文字 · 1×') : speed ? t('Text · 2×|文字 · 2×') : t('Text · Instant|文字 · 即时')}
        </button>}
        <button className="rounded bg-black/80 px-3 py-2 text-body text-white/80" onClick={skip}>
          {t('Skip to next action ›|跳到下一步 ›')}
        </button>
      </div>
    </div>
  );
}
