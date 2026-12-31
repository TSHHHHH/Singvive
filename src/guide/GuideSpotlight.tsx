import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// Try the side facing the centre of the screen first. Above/below also
// works for wide cards and the phone's bottom tabs.
function position(anchor: Box, card: Box) {
  const gap = 18;
  const x = anchor.left + anchor.width / 2;
  const y = anchor.top + anchor.height / 2;
  const left = clamp(x - card.width / 2, 12, innerWidth - card.width - 12);
  const top = clamp(y - card.height / 2, 12, innerHeight - card.height - 12);
  if (innerWidth - anchor.right >= card.width + gap + 12 && x < innerWidth / 2)
    return { left: anchor.right + gap, top, edge: 'left', arrow: y - top };
  if (anchor.left >= card.width + gap + 12 && x >= innerWidth / 2)
    return { left: anchor.left - card.width - gap, top, edge: 'right', arrow: y - top };
  if (anchor.top > card.height + gap + 12 && y > innerHeight / 2)
    return { left, top: anchor.top - card.height - gap, edge: 'bottom', arrow: x - left };
  if (innerHeight - anchor.bottom >= card.height + gap + 12)
    return { left, top: anchor.bottom + gap, edge: 'top', arrow: x - left };
  return { left, top: Math.max(12, anchor.top - card.height - gap), edge: 'bottom', arrow: x - left };
}

interface Props {
  target: string;
  title: string;
  text: string;
  controls?: ReactNode;
  action?: ReactNode;
  blocking?: boolean;
  moving?: boolean;
}

/** A non-intercepting spotlight over an existing control. Never clones the
 * target or simulates its click. Its owner decides when the action is done. */
export function GuideSpotlight({ target, title, text, controls, action, blocking, moving }: Props) {
  const card = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tip = card.current!;
    const frame = ring.current!;
    let previous: Element | undefined;
    let raf = 0;
    let last = -Infinity;
    const update = () => {
      // Some targets (search actions and map markers) mount asynchronously.
      const element = [...document.querySelectorAll<HTMLElement>(target)].find(node =>
        node.getClientRects().length && !node.closest('[inert]'));
      if (element && previous !== element && !moving) {
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      previous = element;
      const box = element?.getBoundingClientRect();
      if (!box || box.right < 0 || box.bottom < 0 || box.left > innerWidth || box.top > innerHeight) {
        frame.hidden = true;
        tip.style.left = Math.max(12, (innerWidth - tip.offsetWidth) / 2) + 'px';
        tip.style.top = '12px';
        tip.dataset.edge = '';
        return;
      }
      const cardBox = tip.getBoundingClientRect();
      const point = position(box, cardBox);
      // Keep the list of finds readable above the phone's Take all button.
      if (point.edge === 'bottom' && element?.dataset.guide === 'take') {
        const header = document.querySelector('[data-guide="searching"]')?.getBoundingClientRect();
        if (header && header.top > cardBox.height + 48) {
          point.top = header.top - cardBox.height - 42;
        }
      }
      frame.hidden = false;
      Object.assign(frame.style, {
        left: box.left - 4 + 'px', top: box.top - 4 + 'px',
        width: box.width + 8 + 'px', height: box.height + 8 + 'px',
      });
      tip.style.left = point.left + 'px';
      tip.style.top = point.top + 'px';
      tip.dataset.edge = point.edge;
      const length = point.edge === 'top' || point.edge === 'bottom' ? tip.offsetWidth : tip.offsetHeight;
      tip.style.setProperty('--arrow', clamp(point.arrow, 16, length - 16) + 'px');
    };
    const follow = (time: number) => {
      if (time - last >= (moving ? 32 : 150)) { update(); last = time; }
      raf = requestAnimationFrame(follow);
    };
    update();
    raf = requestAnimationFrame(follow);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [target, moving, text]);
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[1300]">
      {blocking && <div className="pointer-events-auto absolute inset-0" />}
      <div ref={ring} aria-hidden className="lesson-ring absolute rounded-md border-2 border-signal" />
      <div ref={card} className="guide-instruction pointer-events-auto absolute rounded-md border border-signal/80 bg-concrete-950 p-3 text-white shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <span className="text-label uppercase text-signal">{title}</span>
          {controls}
        </div>
        <p role="status" className="mt-1 text-read">{text}</p>
        {action}
      </div>
    </div>, document.body,
  );
}
