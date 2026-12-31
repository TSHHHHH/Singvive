import { lazy, Suspense, useEffect } from 'react';
import { useGame } from './game/store';
import { FONT_SIZE_PX, useSetting } from './game/settings';
import { isLocaleId, DEFAULT_LOCALE, ensureLocale } from './i18n';
import { useReducedMotion } from './hooks/useReducedMotion';
import { Menu } from './screens/Menu';
import { TipLayer } from './components/tips';
import { flushPersist } from './game/persistRun';
import { ensureRunRegistered } from './api/scores';
import { useSingleInstance } from './hooks/useSingleInstance';
import { useT } from './i18n';
import { DevToolsMenu } from './dev/DevToolsMenu';
import { DevLootBrowser } from './dev/LootBrowser';
import { DevEnemyBrowser } from './dev/EnemyBrowser';
import { DevIconBrowser } from './dev/IconBrowser';
import { DevLocaleEditor } from './dev/LocaleEditor';
import { DevSoundConsole } from './dev/SoundConsole';
import { useSfx } from './audio/useSfx';

// Leaflet stays out of the menu chunk. Do not statically import spawn/game
// screens here — that pulls the map into first paint.
const CharacterCreate = lazy(() =>
  import('./screens/CharacterCreate').then((m) => ({ default: m.CharacterCreate })),
);
const SpawnSelect = lazy(() =>
  import('./screens/SpawnSelect').then((m) => ({ default: m.SpawnSelect })),
);
const GameScreen = lazy(() =>
  import('./screens/GameScreen').then((m) => ({ default: m.GameScreen })),
);
const DeathScreen = lazy(() =>
  import('./screens/DeathScreen').then((m) => ({ default: m.DeathScreen })),
);

/** Sound effects: volume, unlock, UI clicks and the cue director. */
function SfxSync() {
  useSfx();
  return null;
}

function FontSizeSync() {
  const fontSize = useSetting('fontSize');
  useEffect(() => {
    document.documentElement.style.fontSize = FONT_SIZE_PX[fontSize] ?? FONT_SIZE_PX.md;
  }, [fontSize]);
  return null;
}

/**
 * Hangs the in-app reduce-motion choice on the root element. Every CSS rule
 * that stills animation keys off `.motion-reduce-forced`, never a bare
 * `prefers-reduced-motion` query: that would override an explicit "off"
 * (Windows with animation effects disabled reports reduce). "Auto" still
 * follows the OS through useReducedMotion.
 */
function MotionSync() {
  const reduce = useReducedMotion();
  useEffect(() => {
    document.documentElement.classList.toggle('motion-reduce-forced', reduce);
  }, [reduce]);
  return null;
}

function LocaleSync() {
  const language = useSetting('language');
  useEffect(() => {
    const locale = isLocaleId(language) ? language : DEFAULT_LOCALE;
    document.documentElement.lang = locale === 'zh-Hans' ? 'zh-Hans' : 'en';
    // Doorway events bake copy at roll time — preload the catalog so the first
    // event after a language switch is not stuck on English fallback.
    void ensureLocale(locale);
  }, [language]);
  return null;
}

function PersistFlush() {
  useEffect(() => {
    const onHide = () => flushPersist();
    const onVis = () => {
      if (document.visibilityState === 'hidden') onHide();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onHide);
    };
  }, []);
  return null;
}

/**
 * Registers the run with the score Worker as soon as it is on screen — new or
 * continued. The worldwide board only accepts a score against a registered run.
 */
function RunRegistration() {
  const seed = useGame((s) => (s.phase === 'game' && !s.prologue ? s.seed : ''));
  useEffect(() => {
    if (seed) void ensureRunRegistered(seed);
  }, [seed]);
  return null;
}

/** Shown in a second tab while another one holds the game. */
function AlreadyOpen() {
  const { t } = useT();
  return (
    <div className="flex h-full w-full items-center justify-center bg-concrete-950 p-6">
      <div className="w-full max-w-md text-center">
        <h1 className="text-marquee text-hiss">{t('ui.instance.title')}</h1>
        <p className="mt-2 text-read text-white/50">{t('ui.instance.blurb')}</p>
      </div>
    </div>
  );
}

function ScreenFallback() {
  const { t } = useT();
  return (
    <div className="flex h-full w-full items-center justify-center bg-concrete-950 text-read text-white/40">
      {t('ui.common.loading')}
    </div>
  );
}

export default function App() {
  const phase = useGame((s) => s.phase);
  const inStory = useGame(s => !!s.prologue);
  const instance = useSingleInstance();

  if (instance !== 'owner') {
    return (
      <div className="h-full w-full overflow-hidden">
        <FontSizeSync />
        <MotionSync />
        <LocaleSync />
        {instance === 'blocked' ? <AlreadyOpen /> : <ScreenFallback />}
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-hidden">
      <FontSizeSync />
      <SfxSync />
      <MotionSync />
      <LocaleSync />
      <PersistFlush />
      <RunRegistration />
      <TipLayer />
      {phase === 'menu' && <Menu />}
      <Suspense fallback={<ScreenFallback />}>
        {phase === 'character' && (
          <div className="h-full overflow-y-auto">
            <CharacterCreate />
          </div>
        )}
        {phase === 'spawn' && <SpawnSelect />}
        {/* Combat is an overlay panel inside the game screen — no phase switch. */}
        {phase === 'game' && (inStory
          ? <div className="flex h-full min-h-0 flex-col"><GameScreen /></div>
          : <GameScreen />)}
        {phase === 'death' && <DeathScreen />}
      </Suspense>
      {import.meta.env.DEV && !inStory && <DevToolsMenu />}
      {import.meta.env.DEV && <DevLootBrowser />}
      {import.meta.env.DEV && <DevEnemyBrowser />}
      {import.meta.env.DEV && <DevIconBrowser />}
      {import.meta.env.DEV && <DevLocaleEditor />}
      {import.meta.env.DEV && <DevSoundConsole />}
    </div>
  );
}
