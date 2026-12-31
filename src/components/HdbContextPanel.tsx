import { HdbScoutDie, SCOUT_STAGGER_MS } from './HdbScoutDice';
import { isCarried } from '../game/inventory';
import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/keys';
import { sumTraitMod } from '../game/character';
import { useGame } from '../game/store';
import {
  alarmArmed,
  canCutAlarm,
  gangHostile,
  shaftOpen,
  THEME_RULES,
  cutAlarmChance,
  ROOM_EVENTS,
  breachOutcome,
  currentFloor,
  ENTRY_META,
  encounterChanceKnown,
  encounterChanceReadout,
  isVoidDeckFloor,
  LOCKPICK_ID,
  PICK_MINUTES,
  scaleDoorCost,
  SERVICE_ICON,
  SERVICE_LABEL,
  SHELTER_HEAT_DROP,
  SHELTER_HOURS,
  storeyLabel,
  THEME_META,
  UNIT_META,
  type HdbDungeon,
} from '../game/hdbDungeon';
import { msgOr, useT, type LocaleId, type TVars } from '../i18n';
import { useIsPhoneLayout } from './useIsPhoneLayout';
import { tip } from './tips';
import { Chip, Ledger, LedgerRow, Note, PlaceHead, PlaceStack } from './placeCard';
import { BTN } from './placeCardStyle';

const CONTAINER_ICON: Record<string, IconName> = {
  Medical: 'meter.infection',
  Food: 'meter.hunger',
  Tool: 'action.craft',
  Valuables: 'stat.value',
};

/** Storey tooltip for the landing you stand on, with its theme if it has one. */
function landingTip(
  hdb: HdbDungeon,
  t: (key: string, vars?: TVars) => string,
  locale: LocaleId,
): string {
  const base = t('ui.hdb.storey', { nn: storeyLabel(hdb, hdb.currentLevel) });
  const theme = currentFloor(hdb).theme;
  if (!theme || theme === 'ordinary') return base;
  const label = msgOr(`ui.hdb.theme.${theme}.label`, THEME_META[theme].label, undefined, locale);
  const blurb = msgOr(`ui.hdb.theme.${theme}.blurb`, THEME_META[theme].blurb, undefined, locale);
  return `${base} · ${label}: ${blurb}`;
}

/**
 * The HDB action card: the room picked on your landing strip (scout tiles plus
 * Force / Pick / search / rest / read / service), else a landing summary.
 * `full` for the desktop here card and the phone
 * strips dock; `compact` for the phone timeline foot. Leave lives on the status
 * dock in {@link HdbDungeonModal}; compact keeps one for when the Log tab hides it.
 */
export function HdbContextPanel({
  variant = 'full',
}: {
  variant?: 'full' | 'compact';
}) {
  const { locale, t } = useT();
  const guided = useGame(s => !!s.prologue?.downstairs && !s.prologue.learned.leaveBlock);
  const hdb = useGame((s) => s.hdb);
  const character = useGame((s) => s.character);
  const items = useGame((s) => s.items);
  const pendingSearch = useGame((s) => s.pendingSearch);
  const selUnit = useGame((s) => s.hdbSelUnit);
  const scout = useGame((s) => s.hdbScout);
  const hdbBreach = useGame((s) => s.hdbBreach);
  const hdbPick = useGame((s) => s.hdbPick);
  const hdbUseService = useGame((s) => s.hdbUseService);
  const hdbUseShelter = useGame((s) => s.hdbUseShelter);
  const hdbReadNotice = useGame((s) => s.hdbReadNotice);
  const hdbCutAlarm = useGame((s) => s.hdbCutAlarm);
  const hdbPayToll = useGame((s) => s.hdbPayToll);
  const hdbShaftDrop = useGame((s) => s.hdbShaftDrop);
  const hdbLeave = useGame((s) => s.hdbLeave);
  const isPhone = useIsPhoneLayout();

  if (!hdb || !character) return null;

  const floor = currentFloor(hdb);
  const sel = (selUnit && floor.units.find((u) => u.id === selUnit && u.available)) || null;
  const doorStatus = sel
    ? sel.state === 'cleared'
      ? t('ui.hdb.doorCleared')
      : msgOr(`ui.hdb.entry.${sel.entry}.label`, ENTRY_META[sel.entry].label, undefined, locale)
    : null;

  if (variant === 'compact') {
    const canLeave = hdb.currentLevel === 1 && !pendingSearch;
    const leaveTitle = pendingSearch
      ? t('ui.hdb.leaveNeedSearch')
      : hdb.currentLevel !== 1
          ? t('ui.hdb.leaveNeedVoidDeck')
          : undefined;
    return (
      <div className="space-y-2 text-body">
        <p className="text-concrete-200">{t('ui.hdb.compactHint')}</p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => hdbLeave()}
            disabled={!canLeave}
            {...tip(leaveTitle)}
            className={`${BTN.secondary} w-auto`}
          >
            {t('ui.hdb.leaveBlock')}
          </button>
        </div>
      </div>
    );
  }

  const selVerb = sel ? UNIT_META[sel.type].verb : null;
  const showEncounter =
    selVerb === 'search' || selVerb === 'hazard' || selVerb === 'burn';
  const encounter =
    sel && showEncounter
      ? encounterChanceReadout(
          breachOutcome(hdb, sel, hdb.currentLevel).encounterChance,
          encounterChanceKnown(sel),
        )
      : null;

  const forceOpts = {
    heatMult: sumTraitMod(character.traitIds, 'hdbDoorHeatMult'),
    minutesMult: sumTraitMod(character.traitIds, 'hdbBreachMinutesMult'),
    crowbar: items.some((i) => isCarried(i.container) && i.defId === 'crowbar'),
  };
  const lockpickCount = items
    .filter((i) => isCarried(i.container) && i.defId === LOCKPICK_ID)
    .reduce((n, i) => n + i.stack, 0);

  const busy = !!pendingSearch;
  const levelNn = storeyLabel(hdb, hdb.currentLevel);
  const placeTitle = sel
    ? sel.label
    : isVoidDeckFloor(floor) && floor.units.length === 0
      ? t('ui.hdb.voidDeck')
      : t('ui.hdb.level', { nn: levelNn });

  const unitLabel = sel
    ? msgOr(`ui.hdb.unit.${sel.type}.label`, UNIT_META[sel.type].label, undefined, locale)
    : '';
  const unitBlurb = sel
    ? msgOr(`ui.hdb.unit.${sel.type}.blurb`, UNIT_META[sel.type].blurb, undefined, locale)
    : '';
  const containerCat = sel?.scoutedInfo?.containerCategory;
  const containerLabel = containerCat
    ? msgOr(`ui.hdb.container.${containerCat}`, containerCat, undefined, locale)
    : null;

  const containerValue =
    containerCat && containerLabel ? (
      <span className="inline-flex items-center gap-1.5 text-astral">
        <Icon name={CONTAINER_ICON[containerCat] ?? 'action.inventory'} />
        {containerLabel}
      </span>
    ) : (
      <span className="text-concrete-400">?</span>
    );

  const roomsLeft = floor.units.filter((u) => u.available && u.state !== 'cleared').length;

  const head = (
    <PlaceHead
      icon={sel ? UNIT_META[sel.type].icon : floor.units.length ? 'hdb.unit' : 'hdb.stairwell'}
      title={<span className="tabular-nums">{placeTitle}</span>}
      meta={
        sel ? (
          <span {...tip(unitBlurb)}>{unitLabel}</span>
        ) : floor.units.length > 0 ? (
          <span className="tabular-nums">{t('ui.hdb.roomsLeft', { n: roomsLeft })}</span>
        ) : undefined
      }
      aside={doorStatus ? <Chip>{doorStatus}</Chip> : undefined}
    />
  );

  // A spotted, live alarm gets its own line.
  const eventRow =
    sel && sel.eventKnown && alarmArmed(sel) ? (
      <LedgerRow
        icon="hdb.alarm"
        label={t('ui.hdb.event.alarm.label')}
        tip={t('ui.hdb.event.alarm.tip', { heat: ROOM_EVENTS.alarm.heat })}
      >
        <span className="text-hiss">{t('ui.hdb.event.alarm.value', { n: ROOM_EVENTS.alarm.heat })}</span>
      </LedgerRow>
    ) : null;

  // The room picked this turn plays its corridor read in its own fields.
  const roll =
    sel && scout && scout.unitId === sel.id && scout.locationId === hdb.locationId && scout.level === hdb.currentLevel
      ? scout
      : null;
  const dexDelay = encounter ? SCOUT_STAGGER_MS : 0;
  const scoutLedger = sel ? (
    <Ledger>
      {selVerb === 'fight' && (
        <LedgerRow
          icon="combat.encounter"
          label={t('ui.hdb.scoutEncounter')}
          tip={sel.type === 'den' ? t('ui.hdb.scoutDenFight') : t('ui.hdb.scoutNestFight')}
        >
          <span className="text-hiss">{t('ui.hdb.scoutFight')}</span>
        </LedgerRow>
      )}
      {encounter && (
        <LedgerRow
          icon="combat.encounter"
          label={t('ui.hdb.scoutEncounter')}
          tip={
            encounter.exact
              ? t('ui.hdb.scoutEncounterExact')
              : t('ui.hdb.scoutEncounterEstimate')
          }
        >
          {roll ? (
            <HdbScoutDie key={`p:${sel.id}:${roll.startedAt}`} attr="perception" check={roll.roll.perception} startedAt={roll.startedAt}>
              <span className={encounter.pct >= 50 ? 'text-hiss' : 'text-signal'}>
                {encounter.label}
              </span>
            </HdbScoutDie>
          ) : (
            <span className={encounter.pct >= 50 ? 'text-hiss' : 'text-signal'}>
              {encounter.label}
            </span>
          )}
        </LedgerRow>
      )}
      <LedgerRow
        icon="action.inventory"
        label={t('ui.hdb.scoutContainers')}
        tip={
          containerLabel
            ? `${containerLabel} · ${sel.scoutedInfo?.lootQuality}`
            : t('ui.hdb.scoutContainersUnread')
        }
      >
        {roll ? (
          <HdbScoutDie
            key={`d:${sel.id}:${roll.startedAt}`}
            attr="dexterity"
            check={roll.roll.dexterity}
            startedAt={roll.startedAt}
            delay={dexDelay}
          >
            {containerValue}
          </HdbScoutDie>
        ) : (
          containerValue
        )}
      </LedgerRow>
      {eventRow}
    </Ledger>
  ) : null;

  const entryVerb = sel
    ? msgOr(`ui.hdb.entry.${sel.entry}.verb`, ENTRY_META[sel.entry].verb, undefined, locale)
    : '';
  const outcome = sel ? breachOutcome(hdb, sel, hdb.currentLevel) : null;
  const smash = sel ? sel.entry === 'locked' || sel.entry === 'barricaded' : false;
  const scaledDoor =
    sel && outcome && smash
      ? scaleDoorCost(outcome.minutes, outcome.heat, forceOpts)
      : outcome
        ? { minutes: outcome.minutes, heat: selVerb === 'fight' ? 0 : outcome.heat }
        : null;
  const doorMins = scaledDoor ? Math.round(scaledDoor.minutes) : 0;
  const doorHeat = scaledDoor
    ? selVerb === 'fight'
      ? 0
      : scaledDoor.heat
    : 0;
  // A spotted alarm is priced into the door; an unspotted one is the surprise.
  const alarmHeat = sel && alarmArmed(sel) && sel.eventKnown ? ROOM_EVENTS.alarm.heat : 0;
  const heatBit =
    doorHeat + alarmHeat > 0
      ? t('ui.hdb.heatPlus', { n: doorHeat + alarmHeat })
      : t('ui.hdb.quiet');
  const cutMod =
    (items.some((i) => isCarried(i.container) && i.defId === ROOM_EVENTS.alarm.toolId)
      ? ROOM_EVENTS.alarm.toolBonus
      : 0) + sumTraitMod(character.traitIds, 'hdbPickMod');
  const cutPct = Math.round(cutAlarmChance(character.attributes.wits, cutMod) * 100);
  const doorButtons = sel ? (
    sel.state === 'cleared' ? (
      <Note>{t('ui.hdb.unitClearedBlurb')}</Note>
    ) : selVerb === 'service' && sel.service ? (
      <button
        type="button"
        onClick={() => hdbUseService(sel.id)}
        disabled={busy}
        className={BTN.primary}
      >
        <Icon name={SERVICE_ICON[sel.service]} />{' '}
        {msgOr(`ui.hdb.service.${sel.service}`, SERVICE_LABEL[sel.service], undefined, locale)}
      </button>
    ) : selVerb === 'intel' ? (
      <button
        type="button"
        onClick={() => hdbReadNotice(sel.id)}
        disabled={busy}
        className={BTN.primary}
      >
        <Icon name="hdb.notice" /> {t('ui.hdb.readNotice', { min: 15 })}
      </button>
    ) : selVerb === 'rest' && sel.state === 'breached' ? (
      <button
        type="button"
        onClick={() => hdbUseShelter(sel.id)}
        disabled={busy}
        className={BTN.primary}
      >
        <Icon name="hdb.shelter" />{' '}
        {t('ui.hdb.restShelter', { h: SHELTER_HOURS, heat: SHELTER_HEAT_DROP })}
      </button>
    ) : (
      <div className="flex flex-col gap-2">
        {canCutAlarm(sel) && (
          <button
            type="button"
            onClick={() => hdbCutAlarm(sel.id)}
            disabled={busy}
            {...tip(t('ui.hdb.event.alarm.cutTip', { dc: ROOM_EVENTS.alarm.cutDc, bonus: ROOM_EVENTS.alarm.toolBonus }))}
            className={BTN.secondary}
          >
            <Icon name="hdb.alarm" />{' '}
            {t('ui.hdb.event.alarm.cut', { min: ROOM_EVENTS.alarm.cutMinutes, pct: cutPct })}
          </button>
        )}
        {sel.state !== 'breached' && (
          <button
            type="button"
            data-guide="breach"
            onClick={() => hdbBreach(sel.id)}
            disabled={busy}
            className={BTN.primary}
          >
            <Icon name={doorHeat > 0 ? 'hdb.breach' : 'hdb.unit'} />{' '}
            {t('ui.hdb.breachLine', {
              verb: entryVerb,
              min: doorMins,
              heat: heatBit,
            })}
          </button>
        )}
        {sel.entry === 'locked' && sel.state !== 'breached' && (
          <button
            type="button"
            onClick={() => hdbPick(sel.id)}
            disabled={busy || lockpickCount < 1}
            className={BTN.secondary}
          >
            <Icon name="item.lockpick" />{' '}
            {lockpickCount < 1
              ? t('ui.hdb.pickNeed')
              : t('ui.hdb.pickLine', { min: PICK_MINUTES })}
          </button>
        )}
      </div>
    )
  ) : null;

  // Landing-wide actions a theme brings: the gang toll and the lift-shaft climb.
  const tollItem = THEME_RULES.tollItems.find((id) =>
    items.some((i) => isCarried(i.container) && i.defId === id),
  );
  const landingActions =
    gangHostile(floor) || (hdb.currentLevel !== 1 && shaftOpen(floor)) ? (
      <div className="flex flex-col gap-2">
        {gangHostile(floor) && (
          <button
            type="button"
            onClick={() => hdbPayToll()}
            disabled={busy || !tollItem}
            {...tip(t('ui.hdb.themeAction.tollTip', { pct: Math.round(THEME_RULES.tollEncounterMult * 100) }))}
            className={BTN.secondary}
          >
            <Icon name="hdb.gang" />{' '}
            {tollItem
              ? t('ui.hdb.themeAction.toll', { item: msgOr(`item.${tollItem}`, tollItem, undefined, locale) })
              : t('ui.hdb.themeAction.tollNeed')}
          </button>
        )}
        {hdb.currentLevel !== 1 && shaftOpen(floor) && (
          <button
            type="button"
            onClick={() => hdbShaftDrop()}
            disabled={busy}
            {...tip(t('ui.hdb.themeAction.shaftTip'))}
            className={BTN.secondary}
          >
            <Icon name="hdb.shaft" />{' '}
            {t('ui.hdb.themeAction.shaft', { min: THEME_RULES.shaftMinutes, energy: THEME_RULES.shaftEnergy })}
          </button>
        )}
      </div>
    ) : null;

  // Heat lives on the status dock and the strip; the card only adds what is left to open.
  const levelHint = (
    <div {...tip(landingTip(hdb, t, locale))}>
      <Note>
        {floor.units.length === 0
          ? isVoidDeckFloor(floor)
            ? t('ui.hdb.voidHint')
            : t('ui.hdb.noDoorsHint')
          : isPhone
            ? t('ui.hdb.levelHintPhone')
            : t('ui.hdb.levelHint')}
      </Note>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:[&_.text-body]:text-read lg:[&_.text-micro]:text-body lg:[&_.text-read]:text-title">
      <div className="px-3 pb-2 pt-1 lg:px-0 lg:pt-0">
        <PlaceStack>
          {head}
          {sel ? (
            <>
              {!guided && scoutLedger}
              {doorButtons}
            </>
          ) : (
            !guided && levelHint
          )}
          {landingActions}
        </PlaceStack>
      </div>
    </div>
  );
}
