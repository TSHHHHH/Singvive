import type { Container, ItemInstance } from '../../game/types';
import { itemDef } from '../../game/loot';
import {
  conditionPct,
  dimsFor,
  footprint,
  hasCondition,
  isBroken,
  blockedCellsFor,
} from '../../game/inventory';
import { conditionBarColor, tileColor } from '../../game/itemTileColor';
import { packCellKey } from '../../game/packGrid';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/keys';
import { instanceName, useT } from '../../i18n';
import { itemIcon } from './itemIcon';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DockSectionHeader } from '../DockSectionHeader';
import { tip } from '../tips';

export const CELL = 34;
/** Extra px taken off the scaled icon so art doesn't sit on the cell border. */
const ICON_INSET = 16;

/** Icon size for a grid-placed item — same scale in backpack, stash, and search. */
export function gridItemIconSize(w: number, h: number, cell = CELL): number {
  const inset = cell === CELL ? ICON_INSET : Math.round((ICON_INSET * cell) / CELL);
  return Math.max(1, Math.min(w, h) * cell - inset);
}

export interface DragPreview {
  grid: Container;
  cellX: number;
  cellY: number;
  w: number;
  h: number;
  valid: boolean;
  /** Items the drop would bump out to the loose pile (loose → bag swap). */
  displaced?: string[];
}

interface Props {
  grid: Container;
  title: string;
  /** Optional control next to the title (e.g. `?` tip for PC shortcuts). */
  titleAccessory?: ReactNode;
  stashLocation?: string;
  headerMeter?: ReactNode;
  onToggle?: () => void;
  collapsed?: boolean;
  largeCells?: boolean;
  items: ItemInstance[];
  selectedUid: string | null;
  draggingUid: string | null;
  /** Shift-click multi-selection; dragged together, drawn as selected. */
  multiSelected?: ReadonlySet<string>;
  /** Uids riding along in a group drag (dimmed like the dragged one). */
  draggingUids?: readonly string[];
  preview: DragPreview | null;
  gridRef: (el: HTMLDivElement | null) => void;
  onItemPointerDown: (e: React.PointerEvent, inst: ItemInstance) => void;
  onItemDoubleClick?: (inst: ItemInstance) => void;
  onItemContextMenu?: (e: React.MouseEvent, inst: ItemInstance) => void;
  onItemPointerEnter?: (e: React.PointerEvent, inst: ItemInstance) => void;
  onItemPointerLeave?: (inst: ItemInstance) => void;
  onItemPointerMove?: (e: React.PointerEvent, inst: ItemInstance) => void;
  /** Skip the plain hover tip when the richer ItemHoverCard is doing the job. */
  suppressTip?: boolean;
  /** Faint art behind the cells — the backpack shows the bag you're wearing. */
  backdropIcon?: IconName;
}

/** Presentational Tetris grid. Drag state is owned by the parent panel so
 *  items can be dragged across multiple grids. */
export function InventoryGrid({
  grid,
  title,
  titleAccessory,
  stashLocation,
  headerMeter,
  onToggle,
  collapsed = false,
  largeCells = false,
  items,
  selectedUid,
  draggingUid,
  multiSelected,
  draggingUids,
  preview,
  gridRef,
  onItemPointerDown,
  onItemDoubleClick,
  onItemContextMenu,
  onItemPointerEnter,
  onItemPointerLeave,
  onItemPointerMove,
  suppressTip = false,
  backdropIcon,
}: Props) {
  const { locale, t } = useT();
  const contentId = useId();
  const dims = dimsFor(grid);
  const containerRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || !largeCells) return;
    const measure = () => setAvailableWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [largeCells]);
  const maxCell = stashLocation !== undefined ? 68 : 88;
  const cell = largeCells ? Math.max(44, Math.min(maxCell, Math.floor((availableWidth - 2) / dims.w))) : CELL;
  const inset = largeCells && cell >= 64 ? 2 : 1;
  const cells = items.filter((i) => i.container === grid);
  const showPreview = preview && preview.grid === grid;
  const bumped = new Set(showPreview ? (preview.displaced ?? []) : []);
  const swapping = bumped.size > 0;
  const backdropSize = stashLocation !== undefined
    ? cell
    : Math.round(Math.min(dims.w, dims.h * 1.15) * cell);
  const blocked = blockedCellsFor(grid);
  const holes: { x: number; y: number }[] = [];
  if (blocked.size > 0) {
    for (let y = 0; y < dims.h; y++) {
      for (let x = 0; x < dims.w; x++) {
        if (blocked.has(packCellKey(x, y))) holes.push({ x, y });
      }
    }
  }
  const usable = dims.w * dims.h - holes.length;
  const occupied = stashLocation === undefined ? 0 : cells.reduce((total, item) => {
    const { w, h } = footprint(itemDef(item.defId), item.rotated);
    return total + w * h;
  }, 0);

  return (
    <div ref={containerRef} className="min-w-0">
      {onToggle ? (
        <DockSectionHeader title={title} open={!collapsed} onToggle={onToggle} controls={contentId} accessory={titleAccessory} />
      ) : <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-label uppercase text-white/40">
        <span className="inline-flex items-center gap-1.5">
          <span>{title}</span>
          {titleAccessory}
        </span>
        {grid !== 'backpack' && <span className="ml-auto flex items-center gap-1.5 whitespace-nowrap">
          {holes.length > 0 ? t('ui.stats.packCells', { n: usable, w: dims.w, h: dims.h }) : `${dims.w}×${dims.h}`}
        </span>}
      </div>}
      <div id={contentId} hidden={collapsed}>
      {stashLocation !== undefined && (
        <div className="mb-2 flex items-center gap-2 text-body text-white/75">
          <span className="min-w-0 break-words">{stashLocation}</span>
          <span className="ml-auto shrink-0 tabular-nums text-white/60">{occupied} / {usable}</span>
        </div>
      )}
      {headerMeter}
      {!collapsed && <div className="overflow-x-auto overscroll-x-contain">
        <div
          ref={gridRef}
          data-grid={grid}
          data-cell-size={cell}
          className={`relative touch-none select-none rounded border border-white/10 bg-black/40 ${largeCells ? 'mx-auto shadow-inner' : ''}`}
          style={{
            width: dims.w * cell + 2,
            height: dims.h * cell + 2,
            backgroundImage:
              'linear-gradient(#ffffff10 1px, transparent 1px), linear-gradient(90deg, #ffffff10 1px, transparent 1px)',
            backgroundSize: `${cell}px ${cell}px`,
          }}
        >
          {backdropIcon && (stashLocation === undefined || occupied === 0) && (
            <div
              aria-hidden
              className="inv-bag-backdrop pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
            >
              <Icon name={backdropIcon} size={backdropSize} />
            </div>
          )}

          {holes.map((hole) => (
            <div
              key={packCellKey(hole.x, hole.y)}
              className="pointer-events-none absolute z-[1] bg-black/55"
              style={{
                left: hole.x * cell,
                top: hole.y * cell,
                width: cell,
                height: cell,
                backgroundImage:
                  'repeating-linear-gradient(-45deg, transparent, transparent 4px, #ffffff12 4px, #ffffff12 5px)',
              }}
            />
          ))}

          {showPreview && (
            <div
              className="pointer-events-none absolute z-20 rounded"
              style={{
                left: preview!.cellX * cell,
                top: preview!.cellY * cell,
                width: preview!.w * cell - 2,
                height: preview!.h * cell - 2,
                background: !preview!.valid ? '#c0392b55' : swapping ? '#d9a44155' : '#6b8e2355',
                border: `2px dashed ${!preview!.valid ? '#e0342b' : swapping ? '#f0c060' : '#8fbf4b'}`,
              }}
            />
          )}

          {cells.map((inst) => {
            const def = itemDef(inst.defId);
            const { w, h } = footprint(def, inst.rotated);
            const isDragging = draggingUid === inst.uid || !!draggingUids?.includes(inst.uid);
            const isBumped = bumped.has(inst.uid);
            const selected = selectedUid === inst.uid || !!multiSelected?.has(inst.uid);
            const wears = hasCondition(inst);
            const cond = conditionPct(inst);
            const broken = isBroken(inst);
            const displayName = instanceName(inst, locale);
            return (
              <div
                key={inst.uid}
                data-uid={inst.uid}
                data-item={inst.defId}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) => onItemPointerDown(e, inst)}
                onDoubleClick={() => onItemDoubleClick?.(inst)}
                onContextMenu={(e) => onItemContextMenu?.(e, inst)}
                onPointerEnter={(e) => onItemPointerEnter?.(e, inst)}
                onPointerLeave={() => onItemPointerLeave?.(inst)}
                onPointerMove={(e) => onItemPointerMove?.(e, inst)}
                className={`absolute flex cursor-grab flex-col items-center justify-center rounded text-center active:cursor-grabbing ${largeCells ? 'transition-[filter] hover:brightness-125 motion-reduce:transition-none' : ''} ${
                  selected
                    ? 'ring-2 ring-signal'
                    : def.exotic
                      ? 'ring-1 ring-amber-300/70'
                      : 'ring-1 ring-black/40'
                }`}
                style={{
                  left: inst.x * cell + inset,
                  top: inst.y * cell + inset,
                  width: w * cell - 2 * inset,
                  height: h * cell - 2 * inset,
                  background: `${tileColor(def)}${largeCells ? '48' : '66'}`,
                  ...(largeCells
                    ? { border: `1px solid ${tileColor(def)}bb` }
                    : { boxShadow: `inset 0 0 0 1px ${tileColor(def)}` }),
                  opacity: isDragging ? 0.25 : isBumped ? 0.45 : 1,
                  outline: isBumped ? '2px dashed #f0c060' : undefined,
                  outlineOffset: isBumped ? -2 : undefined,
                  zIndex: selected ? 10 : 5,
                }}
                {...tip(
                  suppressTip
                    ? undefined
                    : wears
                      ? `${displayName} — ${cond}%`
                      : displayName,
                )}
              >
                <Icon
                  name={itemIcon(def)}
                  size={largeCells ? Math.round(Math.min(w, h) * cell * 0.72) : gridItemIconSize(w, h)}
                  className="pointer-events-none drop-shadow"
                />
                {def.stackable && inst.stack > 1 && (
                  <span className={`pointer-events-none absolute bottom-0 right-0 rounded-tl px-1 text-micro font-bold tabular-nums text-white ${largeCells ? 'bg-black/80' : 'bg-black/60'}`}>
                    ×{inst.stack}
                  </span>
                )}
                {wears && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-black/50">
                    <span
                      className="block h-full"
                      style={{
                        width: `${cond}%`,
                        background: conditionBarColor(cond, broken),
                      }}
                    />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>}
      {stashLocation !== undefined && !occupied && (
        <p className="mt-2 text-center text-label text-white/50">{t('ui.inventory.stashHint')}</p>
      )}
      </div>
    </div>
  );
}
