import { useI18n } from '@/lib/i18n';
import { useUplinkStore } from '@/lib/contracts/uplink';
import { formatDateTime } from '@/lib/geo/geometry';
import { Notice } from '@/components/ui';

/**
 * Szufelka „Rejestr trafień” — tabela trafień przyjętych przez serwer
 * (status sent + hitId) z dziennika wysyłek: czas, punkt, promień, delivered,
 * hitId oraz potwierdzenia odbioru (hit_ack). Aktualizuje się na żywo.
 */
export function HitsPanel() {
  const { t } = useI18n();
  const uplinkLog = useUplinkStore((s) => s.log);
  const hitRegistry = uplinkLog.filter(
    (entry) => entry.status === 'sent' && entry.hitId
  );

  return (
    <div data-hits-panel>
      {hitRegistry.length === 0 ? (
        <Notice>{t('hits.empty')}</Notice>
      ) : (
        <div className="overflow-x-auto">
          <p className="pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
            {t('hits.title')} ({hitRegistry.length})
          </p>
          <table className="w-full border-collapse font-mono text-[11px] tabular-nums">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.05em] text-[var(--text-muted)]">
                  <th className="whitespace-nowrap px-1.5 py-1.5 font-medium">
                    {t('hits.colTime')}
                  </th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 font-medium">
                    {t('hits.colPoint')}
                  </th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 font-medium">
                    {t('hits.colRadius')}
                  </th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 font-medium">
                    {t('hits.colDelivered')}
                  </th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 font-medium">
                    {t('hits.colHitId')}
                  </th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 font-medium">
                    {t('hits.colAcks')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {hitRegistry.map((entry) => (
                  <tr key={entry.id} className="align-top">
                    <td className="whitespace-nowrap px-1.5 py-1.5 text-[var(--text-muted)]">
                      {formatDateTime(entry.at)}
                    </td>
                    <td className="whitespace-nowrap px-1.5 py-1.5 text-[var(--text-secondary)]">
                      {entry.payload.lat.toFixed(5)},{' '}
                      {entry.payload.lon.toFixed(5)}
                    </td>
                    <td className="whitespace-nowrap px-1.5 py-1.5 text-[var(--text-secondary)]">
                      {entry.payload.hitRadiusM.toFixed(1)} m
                    </td>
                    <td className="whitespace-nowrap px-1.5 py-1.5 text-[var(--text-secondary)]">
                      {entry.delivered ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-1.5 py-1.5 text-[var(--text-secondary)]">
                      {entry.hitId}
                    </td>
                    <td className="min-w-[140px] px-1.5 py-1.5 text-[var(--text-secondary)]">
                      {entry.acks.length > 0
                        ? entry.acks
                            .map(
                              (ack) =>
                                `${ack.receiverId ?? '?'}${
                                  ack.label ? ` (${ack.label})` : ''
                                }: ${ack.status}`
                            )
                            .join(' · ')
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
        </div>
      )}
    </div>
  );
}
