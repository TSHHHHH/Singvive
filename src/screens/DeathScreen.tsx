import { useEffect, useState } from 'react';
import {
  fetchOnlineScores,
  submitDedupeKey,
  submitOnlineScoreOnce,
  type OnlineScore,
} from '../api/scores';
import { ScoreBoard } from '../components/ScoreBoard';
import { useShallow } from 'zustand/react/shallow';
import { useGame } from '../game/store';
import { DEATH_TEXT, scoreDayMult } from '../game/survival';
import { useT } from '../i18n';
import type { TVars } from '../i18n';

type WorldStatus = 'pending' | 'ok' | 'offline' | 'limited' | 'invalid';

export function DeathScreen() {
  const {
    deathCause,
    finalScore,
    day,
    kills,
    highScores,
    character,
    escaped,
    seed,
    resetToMenu,
  } = useGame(
    useShallow((s) => ({
      deathCause: s.deathCause,
      finalScore: s.finalScore,
      day: s.day,
      kills: s.kills,
      highScores: s.highScores,
      character: s.character,
      escaped: s.escaped,
      seed: s.seed,
      resetToMenu: s.resetToMenu,
    })),
  );
  const { t, locale } = useT();
  const inStory = useGame(s => !!s.prologue);
  const mult = scoreDayMult(day);
  const [world, setWorld] = useState<OnlineScore[] | null | undefined>(undefined);
  const [worldStatus, setWorldStatus] = useState<WorldStatus>('pending');
  const [postedId, setPostedId] = useState<number | undefined>(undefined);
  const [rank, setRank] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (inStory) return;
    let cancelled = false;
    const key = submitDedupeKey(seed, finalScore, escaped);

    void (async () => {
      if (!seed) {
        setWorldStatus('offline');
      } else {
        const result = await submitOnlineScoreOnce(key, {
          name: character?.name ?? 'Survivor',
          days: day,
          score: finalScore,
          cause: escaped
            ? 'Escaped Singapore by evac.'
            : deathCause
              ? DEATH_TEXT[deathCause]
              : 'Gone.',
          seed,
          escaped,
          kills,
        });
        if (cancelled) return;
        if (result.ok) {
          setPostedId(result.id);
          setRank(result.rank);
          setWorldStatus('ok');
        } else {
          setWorldStatus(result.reason);
        }
      }

      const list = await fetchOnlineScores();
      if (!cancelled) setWorld(list);
    })();

    return () => {
      cancelled = true;
    };
  }, [character?.name, day, deathCause, escaped, finalScore, kills, seed, inStory]);

  const localRows = highScores.slice(0, 5).map((h) => ({
    name: h.name,
    days: h.days,
    score: h.score,
    escaped: h.cause === 'Escaped Singapore by evac.',
  }));

  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <div className="w-full max-w-md text-center">
        {/* Decorative glyph, not type — sized as an icon, off the scale. */}
        <div className="mb-2 text-[3.75rem] leading-none">{escaped ? '🚁' : '💀'}</div>
        <h1 className={`text-marquee ${escaped ? 'text-signal' : 'text-hiss'}`}>
          {escaped ? t('ui.death.escaped') : t('ui.death.died')}
        </h1>
        <p className="mt-1 text-read text-white/50">
          {escaped
            ? t('ui.death.escapeBlurb')
            : deathCause
              ? t(`ui.death.causes.${deathCause}`)
              : t('ui.death.gone')}
        </p>

        <div className="mt-6 grid grid-cols-3 gap-2 text-center">
          <Stat label={t('ui.death.days')} value={day} />
          <Stat label={t('ui.death.kills')} value={kills} />
          <Stat label={t('ui.death.score')} value={finalScore} />
        </div>

        <p className="mt-4 text-read text-white/50">
          {t(escaped ? 'ui.death.escapeSummary' : day === 1 ? 'ui.death.survivedOne' : 'ui.death.survivedMany', {
            name: character?.name ?? t('ui.create.survivor'), day,
          })}
          {day > 1 && t('ui.death.scoreMultiplier', { mult: mult.toFixed(1) })}
        </p>

        {inStory ? <p className="mt-3 text-body text-white/60">
          {locale === 'zh-Hans' ? '序章教学不计分。你的生存存档保持不变。' : 'The prologue is unranked. Your survival save is unchanged.'}
        </p> : <>
        <p className="mt-3 text-body text-white/40">{statusCopy(worldStatus, rank, t)}</p>

        {localRows.length > 0 && (
          <div className="mt-6 text-left">
            <h2 className="mb-2 text-plate uppercase text-white/40">
              {t('ui.death.thisDevice')}
            </h2>
            <ScoreBoard rows={localRows} />
          </div>
        )}

        <div className="mt-6 text-left">
          <h2 className="mb-2 text-plate uppercase text-white/40">
            {t('ui.death.worldwide')}
          </h2>
          {world === undefined ? (
            <p className="text-read text-white/40">{t('ui.death.loadingWorld')}</p>
          ) : world === null ? (
            <p className="text-read text-white/40">{t('ui.death.worldUnreachable')}</p>
          ) : (
            <ScoreBoard
              rows={world.slice(0, 10)}
              highlightId={postedId}
              empty={t('ui.death.noWorldScores')}
            />
          )}
        </div>

        </>}
        <button
          onClick={resetToMenu}
          className="mt-8 rounded-sm bg-signal/80 px-8 py-3 font-bold text-black hover:bg-signal"
        >
          {t('ui.death.tryAgain')}
        </button>
      </div>
    </div>
  );
}

function statusCopy(
  status: WorldStatus,
  rank: number | undefined,
  t: (key: string, vars?: TVars) => string,
): string {
  if (status === 'pending') return t('ui.death.posting');
  if (status === 'ok' && rank != null) return t('ui.death.rank', { rank });
  if (status === 'ok') return t('ui.death.posted');
  if (status === 'limited') return t('ui.death.rateLimited');
  if (status === 'invalid') return t('ui.death.invalid');
  return t('ui.death.unreachableSaved');
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/15 bg-concrete-900/80 py-3">
      <div className="text-marquee text-signal tabular-nums">{value}</div>
      <div className="text-plate uppercase text-white/40">{label}</div>
    </div>
  );
}
