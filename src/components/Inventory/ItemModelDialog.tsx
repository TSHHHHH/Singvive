import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../i18n';
import { ModalShell } from '../ModalShell';
import { ItemInspectBody } from './ItemInspectBody';
import type { mountModel } from './itemModel';

import type { ModelId } from './itemModelIds';

type Props = Pick<ComponentProps<typeof ItemInspectBody>, 'inst' | 'equipment' | 'equipSlot'> & {
  model: ModelId;
  onClose: () => void;
};

export function ItemModelDialog({ model, onClose, ...details }: Props) {
  const { t } = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<ReturnType<typeof mountModel> | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    let cancelled = false;
    const el = canvas.current!;
    const fail = () => {
      if (!cancelled) setStatus('failed');
    };
    el.addEventListener('webglcontextlost', fail);
    void import('./itemModel')
      .then(({ mountModel }) => {
        if (cancelled) return;
        viewer.current = mountModel(el, model);
        setStatus('ready');
      })
      .catch(fail);
    return () => {
      cancelled = true;
      el.removeEventListener('webglcontextlost', fail);
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, [model]);
  const control =
    'min-h-10 min-w-10 rounded border border-white/15 px-2 text-body hover:bg-white/10';
  return createPortal(
    <ModalShell title={t('ui.inventory.inspect3d')} maxWidth="md" onClose={onClose}>
      <div className="relative mb-3 overflow-hidden rounded-lg border border-white/10 bg-[radial-gradient(ellipse_at_center,#414944,#191f1f)]">
        <canvas
          ref={canvas}
          aria-label={t('ui.inventory.modelHint')}
          className="block h-[min(36vh,19rem)] w-full cursor-grab touch-none active:cursor-grabbing"
        />
        {status !== 'ready' && (
          <div role="status" className="absolute inset-0 grid place-items-center text-body">
            {status === 'failed' ? t('ui.inventory.modelUnavailable') : '…'}
          </div>
        )}
        {status === 'ready' && (
          <div className="flex flex-wrap items-center gap-1 p-2">
            <span className="mr-auto text-label text-white/70">{t('ui.inventory.modelHint')}</span>
            <button
              type="button"
              className={control}
              aria-label={t('ui.inventory.modelOut')}
              onClick={() => viewer.current?.scale(0.8)}
            >
              −
            </button>
            <button type="button" className={control} onClick={() => viewer.current?.reset()}>
              {t('ui.inventory.modelReset')}
            </button>
            <button
              type="button"
              className={control}
              aria-label={t('ui.inventory.modelIn')}
              onClick={() => viewer.current?.scale(1.25)}
            >
              +
            </button>
          </div>
        )}
      </div>
      <ItemInspectBody {...details} />
    </ModalShell>,
    document.body,
  );
}
