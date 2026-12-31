import { HEAT_MULT, heatAt } from '../game/activity';
import { useGame } from '../game/store';
import { useT } from '../i18n';

export function ActivityBadge({ id, here }: { id: string; here: boolean }) {
  const { t } = useT();
  const activity = useGame(s => s.activity);
  const now = useGame(s => (s.day - 1) * 24 + s.hour);
  const busy = useGame(s => !!(s.combat || s.travelAnim || s.pendingEvent || s.pendingSearch || s.hdb || s.tunnel));
  const level = heatAt(activity, id, now);
  const scene = activity.events.find(e => e.locationId === id && e.expiresAt > now);
  if (!level && !scene) return null;
  return (
    <div className="flex flex-col gap-1 text-label">
      {level > 0 && <span className="text-orange-300">{t('ui.heat.risk', { n: HEAT_MULT[level] })}</span>}
      {scene && <>
        <span className="text-signal">{t(`ui.heat.${scene.kind}`)} · {t('ui.heat.remaining', {
          n: Math.ceil((scene.expiresAt - now) * 60),
        })}</span>
        {here && <button type="button" disabled={busy}
          className="min-h-10 rounded border border-signal/60 bg-signal/10 px-3 text-signal disabled:opacity-50"
          onClick={() => useGame.getState().investigateActivity(scene.id)}>
          {t('ui.heat.investigate')}
        </button>}
      </>}
    </div>
  );
}
