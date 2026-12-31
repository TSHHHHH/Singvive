import { useState, type ReactNode } from 'react';
import { useGame } from '../../game/store';
import { itemDef } from '../../game/loot';
import {
  BACKPACK,
  canTearForRags,
  conditionOf,
  conditionPct,
  hasCondition,
  isTwoHandedEquipped,
  canEquip,
  carriedWeight,
  isCarried,
  loadEffectsFor,
  LOOSE,
  maxCarry,
  TEMP_STASH,
  TEAR_CONDITION_COST,
  TEAR_RAGS_YIELD,
} from '../../game/inventory';
import { holsteredFirearm, loadedRoundsOf, magazineSizeFor } from '../../game/firearms';
import { fullEquipment } from '../../game/equipmentSlots';
import { conditionBarColor } from '../../game/itemTileColor';
import type { EquipSlot } from '../../game/types';
import { hasTraitFlag, sumTraitMod } from '../../game/character';
import {
  countOf,
  FIELD_REPAIRS,
  REPAIR_INPUTS,
  REPAIR_TOOL,
} from '../../game/crafting';
import { InventoryGrid } from './InventoryGrid';
import { bagBackdropIcon, itemIcon } from './itemIcon';
import { Icon } from '../../icons/Icon';
import { EQUIP_SLOTS } from './equipSlots';
import { isConsumableUsable } from './itemStatLines';
import { ItemInspectBody } from './ItemInspectBody';
import { useInventoryInteraction } from './InventoryInteractionContext';
import { TipHint } from '../TipHint';
import { HELP_BUTTON_CLASS } from '../GuideInfoButton';
import { LOAD_TIP_CLASS, LoadTipBody } from '../loadTip';
import { loadTierShown, loadTierTone } from '../loadTier';
import { CarriedList } from './CarriedList';
import { LoadStatusIcon } from '../LoadStatusIcon';
import { useDiscardGate } from './useDiscardGate';
import { torsoCarryMult } from '../../game/survival';
import { instanceName, itemName, traitEffects, useT } from '../../i18n';
import { sheetRow } from '../../game/statSheet';
import { useLiveStatSheet } from '../useLiveStatSheet';
import { tip } from '../tips';

const PC_INVENTORY_HINT_KEYS = [
  { actionKey: 'ui.inventory.inspect', keysKey: 'ui.inventory.hoverGesture' },
  { actionKey: 'ui.inventory.useOrEquip', keysKey: 'ui.inventory.doubleClickGesture' },
  { actionKey: 'ui.inventory.stashOrPack', keysKey: 'ui.inventory.ctrlClickGesture' },
  { actionKey: 'ui.inventory.quickActions', keysKey: 'ui.inventory.rightClickGesture' },
  { actionKey: 'ui.inventory.moveRotate', keysKey: 'ui.inventory.dragRotateGesture' },
  { actionKey: 'ui.inventory.multiSelect', keysKey: 'ui.inventory.shiftClickGesture' },
  { actionKey: 'ui.inventory.throwAway', keysKey: 'ui.inventory.dragOutGesture' },
] as const;

const TOUCH_INVENTORY_HINT_KEYS = [
  { actionKey: 'ui.inventory.inspect', keysKey: 'ui.inventory.holdGesture' },
  { actionKey: 'ui.inventory.selectItem', keysKey: 'ui.inventory.tapGesture' },
  { actionKey: 'ui.inventory.move', keysKey: 'ui.inventory.dragGesture' },
  { actionKey: 'ui.inventory.throwAway', keysKey: 'ui.inventory.dragOutGesture' },
] as const;

function InventoryControlsHint({ coarse }: { coarse: boolean }): ReactNode {
  const { t } = useT();
  const rows = coarse ? TOUCH_INVENTORY_HINT_KEYS : PC_INVENTORY_HINT_KEYS;
  return (
    <TipHint
      tip={
        <div className="space-y-1 text-micro normal-case tracking-normal">
          <div className="mb-1.5 text-label uppercase text-white/35">
            {t('ui.inventory.controls')}
          </div>
          {rows.map((row) => (
            <div key={row.actionKey} className="flex items-baseline justify-between gap-4">
              <span className="text-concrete-200">{t(row.actionKey)}</span>
              <span className="shrink-0 tabular-nums text-white/45">{t(row.keysKey)}</span>
            </div>
          ))}
        </div>
      }
      tipClassName="w-max min-w-[12rem] rounded-lg border border-white/15 bg-concrete-900 p-2.5 text-left shadow-signage"
      className="inline-flex"
    >
      <button
        type="button"
        aria-label={t('ui.inventory.controlsAria')}
        className={HELP_BUTTON_CLASS}
      >
        ?
      </button>
    </TipHint>
  );
}

export type InventoryLayout = 'full' | 'backpack' | 'equipStash';

function GearSummary({ loadKg, overloaded }: { loadKg: number; overloaded: boolean }) {
  const { t } = useT();
  const sheet = useLiveStatSheet();
  if (!sheet) return null;
  const attackRow = sheetRow(sheet, 'attack');
  const defenseRow = sheetRow(sheet, 'defence');
  if (!attackRow || !defenseRow) return null;
  const attack = Math.round(attackRow.total);
  return (
    <dl className="grid grid-cols-3 divide-x divide-white/10 rounded-md border border-white/10 bg-black/25 py-2 text-center">
      {[
        [t('ui.survivor.defence'), defenseRow.total, 'text-signal'],
        [t('ui.survivor.attack'), attack >= 0 ? `+${attack}` : attack, 'text-signal'],
        [t('ui.survivor.carry'), `${loadKg.toFixed(1)} kg`, overloaded ? 'text-hiss' : 'text-signal'],
      ].map(([label, value, tone]) => (
        <div key={label}>
          <dt className="text-label text-white/60">{label}</dt>
          <dd className={`text-read tabular-nums ${tone}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function InventoryPanel({
  onClose,
  layout = 'full',
  collapsed = false,
  onToggle,
}: {
  onClose?: () => void;
  layout?: InventoryLayout;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const { locale, t } = useT();
  const items = useGame((s) => s.items);
  const equipment = useGame((s) => s.equipment);
  const character = useGame((s) => s.character);
  const bodyParts = useGame((s) => s.bodyParts);
  const currentPositionId = useGame((s) => s.currentPositionId);
  const locations = useGame((s) => s.locations);
  const applyItem = useGame((s) => s.applyItem);
  const rotateItem = useGame((s) => s.rotateItem);
  const sortBackpack = useGame((s) => s.sortBackpack);
  const transferItem = useGame((s) => s.transferItem);
  const equipItem = useGame((s) => s.equipItem);
  const unequipItem = useGame((s) => s.unequipItem);
  const repairItem = useGame((s) => s.repairItem);
  const tearForRags = useGame((s) => s.tearForRags);
  const confirmTempStash = useGame((s) => s.confirmTempStash);
  const inCombat = useGame((s) => !!s.combat && !s.combat.over);
  const { gate: gateDiscard, dialog: discardDialog } = useDiscardGate();

  const {
    selectedUid,
    setSelectedUid,
    multiSelected,
    clearMultiSelected,
    requestDiscard,
    dragUid,
    dragUids,
    drag,
    stashContainer,
    hasTempStash,
    inTunnel,
    pcShortcuts,
    coarse,
    gridPreview,
    registerGrid,
    registerSlot,
    onItemPointerDown,
    onItemDoubleClick,
    onItemContextMenu,
    onItemPointerEnter,
    onItemPointerLeave,
    onItemPointerMove,
    equippedSlotOf,
  } = useInventoryInteraction();

  // Phone inspect strip: hover peeks without locking actions (legacy behavior).
  const [hoveredEquipSlot, setHoveredEquipSlot] = useState<EquipSlot | null>(null);

  const hereLoc = currentPositionId ? locations[currentPositionId] : null;

  const equippedList = EQUIP_SLOTS.map(({ slot }) => equipment[slot]).filter(
    (i): i is NonNullable<typeof i> => i != null,
  );
  const selected =
    items.find((i) => i.uid === selectedUid) ??
    equippedList.find((i) => i.uid === selectedUid) ??
    null;

  const showInspect = layout === 'full';
  const desktopGear = layout === 'equipStash';
  const [stashClosed, setStashClosed] = useState(false);
  const showEquip = layout === 'full' || layout === 'equipStash';
  const showBackpack = layout === 'full' || layout === 'backpack';
  const showStash = layout === 'full' || layout === 'equipStash';

  const hoveredEquip =
    showInspect && !drag && hoveredEquipSlot ? equipment[hoveredEquipSlot] : null;
  const inspected = hoveredEquip ?? selected;
  const showActions = selected != null && inspected?.uid === selected.uid;
  const inspectedEquipSlot = inspected ? equippedSlotOf(inspected.uid) : null;
  const def = inspected ? itemDef(inspected.defId) : null;
  const usable = def != null && isConsumableUsable(def) && !inspectedEquipSlot;
  const canRotate = def != null && def.w !== def.h && !inspectedEquipSlot;

  const fieldKit =
    def?.effect.kind === 'weapon'
      ? FIELD_REPAIRS.find(
          (f) => f.melee !== (def.effect as { ranged: boolean }).ranged && countOf(items, f.defId) > 0,
        )
      : undefined;
  const repairable = inspected != null && hasCondition(inspected) && conditionOf(inspected) < 100;
  const tearable =
    inspected != null &&
    def != null &&
    canTearForRags(def) &&
    conditionOf(inspected) >= TEAR_CONDITION_COST;

  const eq = fullEquipment(equipment);
  const holstered = holsteredFirearm(eq);
  const holsterLoaded = holstered ? loadedRoundsOf(holstered) : 0;
  const holsterCap = holstered ? magazineSizeFor(itemDef(holstered.defId)) : 0;

  const carryMod = character ? sumTraitMod(character.traitIds, 'carryCapacityMod') : 0;
  const torsoCarry = torsoCarryMult(bodyParts);
  const carry = character ? maxCarry(character.attributes, equipment, carryMod, torsoCarry) : 0;
  const loadKg = carriedWeight(items, equipment);
  const fx = character
    ? loadEffectsFor(items, character.attributes, equipment, carryMod, torsoCarry)
    : null;
  // Bar spans 0..200% (the hard cap): the midpoint is your limit.
  const loadPct = carry > 0 ? (loadKg / carry) * 50 : 0;
  const barClass =
    !fx || fx.strain <= 0 ? 'bg-signal' : fx.ratio < 1 ? 'bg-amber-400' : 'bg-hiss';

  // Lives in the Backpack header so it shows without scrolling, even collapsed.
  const loadMeter = (
    <span className="flex min-w-0 items-center gap-1.5 text-body">
      {fx && <LoadStatusIcon fx={fx} loadKg={loadKg} carryKg={carry} />}
      <TipHint
        className="flex min-w-0 items-center gap-1.5"
        placement="bottom"
        tipClassName={LOAD_TIP_CLASS}
        tip={fx ? <LoadTipBody fx={fx} t={t} title={t('ui.inventory.carry')} /> : t('ui.inventory.carry')}
      >
        <span className="sr-only">{t('ui.inventory.carry')}</span>
        <span
          className={`whitespace-nowrap tabular-nums ${fx ? loadTierTone(fx) : 'text-white/60'} ${fx && loadTierShown(fx) ? 'font-semibold' : ''}`}
        >
          {t('ui.inventory.loadKg', { load: loadKg.toFixed(1), carry })}
        </span>
      </TipHint>
    </span>
  );

  const gridHandlers = {
    onItemPointerDown,
    onItemDoubleClick: pcShortcuts ? onItemDoubleClick : undefined,
    onItemContextMenu,
    onItemPointerEnter,
    onItemPointerLeave,
    onItemPointerMove,
    multiSelected,
    draggingUids: dragUids,
    suppressTip: true,
  };

  return (
    <div className="flex flex-col gap-3">
      {onClose && (
        <div className="flex justify-end">
          <button onClick={onClose} className="text-white/50 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {showInspect && (
        <div className="flex h-44 overflow-hidden rounded-lg border border-white/15 bg-concrete-900/80 p-3">
          {inspected && def ? (
            <div className="flex min-h-0 w-full gap-3">
              <div className="min-h-0 w-4/5 overflow-y-auto pr-1">
                <ItemInspectBody
                  inst={inspected}
                  equipment={equipment}
                  equipSlot={inspectedEquipSlot}
                />
              </div>
              <div className="flex w-1/5 min-h-0 flex-col gap-1 overflow-y-auto">
                {showActions ? (
                  <>
                    {inspectedEquipSlot ? (
                      <button
                        onClick={() => {
                          unequipItem(inspectedEquipSlot);
                          setSelectedUid(null);
                        }}
                        className="w-full rounded border border-astral/40 bg-astral/10 px-1.5 py-1 text-body leading-tight text-astral hover:bg-astral/20"
                      >
                        {t('ui.inventory.unequip')}
                      </button>
                    ) : (
                      <>
                        {usable && (
                          <button
                            onClick={() => applyItem(inspected.uid)}
                            disabled={inCombat}
                            {...tip(inCombat ? t('ui.inventory.cannotUseCombat') : undefined)}
                            className={`w-full rounded px-1.5 py-1 text-body font-semibold leading-tight ${
                              inCombat
                                ? 'cursor-not-allowed bg-white/10 text-white/30'
                                : 'bg-signal/80 text-black hover:bg-signal'
                            }`}
                          >
                            {t('ui.inventory.use')}
                          </button>
                        )}
                        {def.slot && (
                          <button
                            onClick={() => {
                              equipItem(inspected.uid, def.slot!);
                              setSelectedUid(null);
                            }}
                            className="w-full rounded border border-astral/40 bg-astral/10 px-1.5 py-1 text-body leading-tight text-astral hover:bg-astral/20"
                          >
                            {t('ui.inventory.equip')}
                          </button>
                        )}
                        {canEquip(def, 'offHand') && def.slot !== 'offHand' && (
                          <button
                            onClick={() => {
                              equipItem(inspected.uid, 'offHand');
                              setSelectedUid(null);
                            }}
                            disabled={isTwoHandedEquipped(equipment)}
                            {...tip(
                              isTwoHandedEquipped(equipment)
                                ? t('ui.inventory.twoHandBlocked')
                                : undefined,
                            )}
                            className={`w-full rounded border px-1.5 py-1 text-body leading-tight ${
                              isTwoHandedEquipped(equipment)
                                ? 'cursor-not-allowed border-white/10 text-white/30'
                                : 'border-astral/40 bg-astral/10 text-astral hover:bg-astral/20'
                            }`}
                          >
                            {t('ui.inventory.equipOffHand')}
                          </button>
                        )}
                        {canRotate && (
                          <button
                            onClick={() => rotateItem(inspected.uid)}
                            className="w-full rounded bg-white/10 px-1.5 py-1 text-body leading-tight hover:bg-white/20"
                            {...tip(t('ui.inventory.rotateHint'))}
                          >
                            {t('ui.inventory.rotate')}
                          </button>
                        )}
                        {stashContainer && (
                          <button
                            onClick={() =>
                              transferItem(
                                inspected.uid,
                                isCarried(inspected.container) ? stashContainer : BACKPACK,
                              )
                            }
                            className="w-full rounded bg-white/10 px-1.5 py-1 text-body leading-tight hover:bg-white/20"
                          >
                            →{' '}
                            {isCarried(inspected.container)
                              ? t('ui.inventory.stash')
                              : t('ui.inventory.pack')}
                          </button>
                        )}
                        {(inspected.container === BACKPACK || inspected.container === LOOSE) && (
                          <button
                            onClick={() =>
                              transferItem(
                                inspected.uid,
                                inspected.container === LOOSE ? BACKPACK : LOOSE,
                              )
                            }
                            className="w-full rounded bg-white/10 px-1.5 py-1 text-body leading-tight hover:bg-white/20"
                          >
                            →{' '}
                            {inspected.container === LOOSE
                              ? t('ui.inventory.pack')
                              : t('ui.inventory.carryLoose')}
                          </button>
                        )}
                        <button
                          onClick={() =>
                            requestDiscard(
                              multiSelected.has(inspected.uid) ? [...multiSelected] : [inspected.uid],
                            )
                          }
                          className="w-full rounded border border-hiss/40 px-1.5 py-1 text-body leading-tight text-hiss/80 hover:bg-hiss/10"
                          {...tip(t('ui.inventory.dropGone'))}
                        >
                          {t('ui.inventory.drop')}
                        </button>
                      </>
                    )}
                    {repairable && (
                      <button
                        onClick={() => repairItem(inspected.uid, fieldKit?.defId)}
                        className="w-full rounded border border-amber-300/40 bg-amber-300/10 px-1.5 py-1 text-body leading-tight text-amber-200 hover:bg-amber-300/20"
                        {...tip(
                          fieldKit
                            ? t('ui.inventory.usesOne', { name: itemName(fieldKit.defId, locale) })
                            : t('ui.inventory.usesInputs', {
                                inputs: Object.entries(REPAIR_INPUTS).map(([id, n]) => `${n}× ${itemName(id, locale)}`).join(' · '),
                                tool: itemName(REPAIR_TOOL, locale),
                              }),
                        )}
                      >
                        {t('ui.inventory.repair')}
                      </button>
                    )}
                    {tearable && (
                      <button
                        onClick={() => tearForRags(inspected.uid)}
                        className="w-full rounded bg-white/10 px-1.5 py-1 text-body leading-tight hover:bg-white/20"
                        {...tip(t('ui.inventory.tearTitle', {
                          cost: TEAR_CONDITION_COST,
                          yield: TEAR_RAGS_YIELD,
                        }))}
                      >
                        {t('ui.inventory.rags')}
                      </button>
                    )}
                  </>
                ) : (
                  <p className="text-center text-micro text-white/25">
                    {t('ui.inventory.clickToAct')}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="m-auto text-center text-body text-white/30">
              {t(coarse ? 'ui.inventory.selectHintTouch' : 'ui.inventory.selectHint')}
            </p>
          )}
        </div>
      )}

      {desktopGear && (
        <h3 className="flex items-center justify-between text-plate text-white/80">
          {t('ui.inventory.wornGear')}
          <span className="text-body tabular-nums text-white/60">{equippedList.length} / {EQUIP_SLOTS.length}</span>
        </h3>
      )}
      {showEquip && (
        <div className={`grid gap-2 ${desktopGear ? 'grid-cols-3' : 'grid-cols-4'}`}>
          {EQUIP_SLOTS.map(({ slot, icon }) => {
            const inst = equipment[slot];
            const eDef = inst ? itemDef(inst.defId) : null;
            const highlighted = drag?.target?.type === 'slot' && drag.target.slot === slot;
            const selectedHere = inst != null && selectedUid === inst.uid;
            const twoHandBlocked =
              slot === 'offHand' && isTwoHandedEquipped(equipment) && !inst;
            const freeHand =
              slot === 'offHand' && !inst && !isTwoHandedEquipped(equipment);
            const slotTip = twoHandBlocked
              ? t('ui.inventory.twoHandBlocked')
              : freeHand
                ? t('ui.inventory.freeHandTip')
                : undefined;
            const cond = inst && hasCondition(inst) ? conditionPct(inst) : null;
            const condWash =
              cond == null
                ? null
                : `${conditionBarColor(conditionOf(inst!), false)}59`;
            return (
              <div
                key={slot}
                ref={(el) => registerSlot(slot, el)}
                onPointerDown={(e) => {
                  if (inst) onItemPointerDown(e, inst);
                }}
                onDoubleClick={() => {
                  if (inst && pcShortcuts) onItemDoubleClick(inst);
                }}
                onContextMenu={(e) => {
                  if (inst) onItemContextMenu(e, inst);
                  else e.preventDefault();
                }}
                onPointerEnter={(e) => {
                  if (inst) onItemPointerEnter(e, inst);
                  if (showInspect && inst) setHoveredEquipSlot(slot);
                }}
                onPointerLeave={() => {
                  if (inst) onItemPointerLeave(inst);
                  if (showInspect) {
                    setHoveredEquipSlot((cur) => (cur === slot ? null : cur));
                  }
                }}
                onPointerMove={(e) => {
                  if (inst) onItemPointerMove(e, inst);
                }}
                className={`relative flex min-w-0 flex-col items-center overflow-hidden border text-center ${desktopGear
                  ? 'min-h-[108px] justify-start gap-1 rounded-lg px-1.5 pb-3 pt-2'
                  : 'min-h-[64px] justify-center gap-0.5 rounded p-1.5'} ${
                  highlighted
                    ? drag?.target && 'valid' in drag.target && drag.target.valid
                      ? 'border-signal bg-signal/20'
                      : 'border-hiss bg-hiss/10'
                    : selectedHere
                      ? desktopGear ? 'border-amber-400 bg-amber-400/10' : 'border-signal bg-signal/10'
                      : twoHandBlocked
                        ? 'border-white/5 bg-black/20 opacity-50'
                        : desktopGear && inst
                          ? 'border-white/20 bg-gradient-to-b from-white/10 to-white/[0.025] hover:border-amber-300/60'
                          : 'border-white/10 bg-black/40'
                } ${inst ? 'cursor-pointer' : ''}`}
                {...tip(slotTip)}
              >
                {desktopGear && cond != null && inst ? (
                  <div className="pointer-events-none absolute inset-x-2 bottom-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${cond}%`, background: conditionBarColor(conditionOf(inst), cond === 0) }} />
                  </div>
                ) : cond != null && condWash && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0"
                    style={{ height: `${cond}%`, background: condWash }}
                    aria-hidden
                  />
                )}
                <span className={`relative z-[1] text-label uppercase ${desktopGear ? 'text-white/60' : 'text-white/40'}`}>
                  {t(`ui.slots.${slot}`)}
                </span>
                {desktopGear ? (
                  <>
                    <div className="flex h-11 items-center">
                      {eDef ? <Icon name={itemIcon(eDef)} size={42} /> :
                        <Icon name={slot === 'firearm' ? 'item.pistol' : icon} size={32} className="opacity-25 grayscale" />}
                    </div>
                    <span className="w-full break-words text-label text-white/90">
                      {inst ? instanceName(inst, locale) : twoHandBlocked ? '2H' : freeHand ? t('ui.inventory.freeHand') : null}
                    </span>
                  </>
                ) : eDef && inst ? (
                  <Icon name={itemIcon(eDef)} size={18} className="relative z-[1]" />
                ) : twoHandBlocked ? (
                  <span className="relative z-[1] text-micro text-white/25">2H</span>
                ) : freeHand ? (
                  <span className="relative z-[1] text-micro text-signal/70">
                    {t('ui.inventory.freeHand')}
                  </span>
                ) : (
                  <Icon name={icon} size={24} className="relative z-[1] opacity-20" />
                )}
              </div>
            );
          })}
        </div>
      )}

      {desktopGear && <GearSummary loadKg={loadKg} overloaded={loadKg > carry} />}

      {showBackpack && (
        <>
          <InventoryGrid
            grid={BACKPACK}
            title={t('ui.inventory.backpack')}
            headerMeter={
              <div className="mb-2.5 flex items-center gap-3">
                <div aria-hidden className="relative h-1 flex-1 rounded-full bg-white/10">
                  <div className="absolute inset-y-0 right-0 w-1/2 rounded-r-full bg-hiss/15" />
                  <div
                    className={`relative h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none ${barClass}`}
                    style={{ width: `${Math.min(100, loadPct)}%` }}
                  />
                  <div className="absolute -inset-y-0.5 left-1/2 w-px bg-white/80" />
                </div>
                {character && hasTraitFlag(character.traitIds, 'canSortBackpack') && (
                  <button
                    type="button"
                    disabled={inCombat || !!drag}
                    {...tip(inCombat ? t('ui.inventory.sortPackCombat') : traitEffects('efficient_packer', locale)[0])}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded border border-signal/30 bg-signal/5 px-2.5 text-label text-signal hover:bg-signal/15 disabled:opacity-40"
                    onClick={() => {
                      clearMultiSelected();
                      setSelectedUid(null);
                      sortBackpack();
                    }}
                  >
                    <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                      <path d="M1 1h7v5H1zM10 1h3v5h-3zM1 8h3v5H1zM6 8h7v5H6z" />
                    </svg>
                    {t('ui.inventory.sortPack')}
                  </button>
                )}
              </div>
            }
            titleAccessory={
              <span className="flex min-w-0 items-center gap-2">
                {loadMeter}
                <InventoryControlsHint coarse={coarse} />
              </span>
            }
            onToggle={onToggle}
            collapsed={collapsed}
            largeCells
            items={items}
            selectedUid={selectedUid}
            draggingUid={dragUid}
            preview={gridPreview(BACKPACK)}
            gridRef={(el) => registerGrid(BACKPACK, el)}
            backdropIcon={bagBackdropIcon(equipment.bag ? itemDef(equipment.bag.defId) : null)}
            {...gridHandlers}
          />

          {!collapsed && (
            <>
              <CarriedList
                items={items}
                selectedUid={selectedUid}
                draggingUid={dragUid}
                dropActive={drag?.target?.type === 'grid' && drag.target.container === LOOSE}
                dropValid={
                  drag?.target?.type === 'grid' && drag.target.container === LOOSE && drag.target.valid
                }
                listRef={(el) => registerGrid(LOOSE, el)}
                {...gridHandlers}
              />

              {holstered && (
                <div className="text-body">
                  <span className={holsterLoaded === 0 ? 'font-semibold text-hiss' : 'text-white/50'}>
                    {t('ui.inventory.holstered', { n: holsterLoaded, cap: holsterCap })}
                  </span>
                </div>
              )}
            </>
          )}
        </>
      )}

      {showStash && hasTempStash && (
        <div className="rounded-lg border border-amber-300/30 bg-amber-300/5 p-2">
          <InventoryGrid
            grid="temp:crawl"
            title={t('ui.inventory.tempStash')}
            items={items}
            selectedUid={selectedUid}
            draggingUid={dragUid}
            preview={gridPreview(TEMP_STASH)}
            gridRef={(el) => registerGrid(TEMP_STASH, el)}
            {...gridHandlers}
          />
          <button
            type="button"
            onClick={() =>
              gateDiscard(
                items.filter((i) => i.container === TEMP_STASH).map((i) => i.uid),
                confirmTempStash,
              )
            }
            className="mt-2 w-full rounded bg-signal/80 py-1.5 text-body font-bold text-black hover:bg-signal"
          >
            {t('ui.inventory.confirmAbandon')}
          </button>
          {discardDialog}
        </div>
      )}

      {showStash && inTunnel && !hasTempStash && (
        <p className="text-micro text-white/35">{t('ui.inventory.stashLocked')}</p>
      )}

      {showStash && stashContainer && (
        <div className={desktopGear ? 'rounded-lg border border-white/15 bg-black/15 p-2.5' : 'contents'}>
          <InventoryGrid
            grid={stashContainer}
            title={desktopGear ? t('ui.phone.stash') : t('ui.inventory.stashNamed', { name: hereLoc!.name })}
            stashLocation={desktopGear ? hereLoc!.name : undefined}
            largeCells={desktopGear}
            backdropIcon={desktopGear ? 'action.stash' : undefined}
            collapsed={desktopGear && stashClosed}
            onToggle={desktopGear ? () => setStashClosed(!stashClosed) : undefined}
            items={items}
            selectedUid={selectedUid}
            draggingUid={dragUid}
            preview={gridPreview(stashContainer)}
            gridRef={(el) => registerGrid(stashContainer, el)}
            {...gridHandlers}
          />
        </div>
      )}
    </div>
  );
}
