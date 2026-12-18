import { useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import {
  useUplinkStore,
  type UplinkLogEntry,
} from '@/lib/contracts/uplink';
import { formatDateTime } from '@/lib/geo/geometry';
import {
  ActionButton,
  FieldLabel,
  Notice,
  inputClass,
} from '@/components/ui';

const STATUS_LABEL_KEY: Record<UplinkLogEntry['status'], MessageKey> = {
  mock: 'uplink.status.mock',
  sent: 'uplink.status.sent',
  error: 'uplink.status.error',
};

const STATUS_CLASS: Record<UplinkLogEntry['status'], string> = {
  mock: 'text-[var(--status-warning)]',
  sent: 'text-[var(--status-clear)]',
  error: 'text-[var(--status-blocked)]',
};

/**
 * Kategoria Ustawień „Wysyłka” (dawniej moduł na pasku bocznym).
 * Płaska lista wierszy oddzielonych pojedynczą linią — bez kart.
 */
export function UplinkSettingsCategory() {
  const { t } = useI18n();
  const config = useUplinkStore((s) => s.config);
  const log = useUplinkStore((s) => s.log);
  const setConfig = useUplinkStore((s) => s.setConfig);
  const clearLog = useUplinkStore((s) => s.clearLog);

  const [endpoint, setEndpoint] = useState(config.endpoint);
  const [headerName, setHeaderName] = useState(config.headerName);
  const [headerValue, setHeaderValue] = useState(config.headerValue);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setConfig({
      endpoint: endpoint.trim(),
      headerName: headerName.trim(),
      headerValue: headerValue.trim(),
    });
    setSaved(true);
  };

  return (
    <div className="space-y-3" data-settings-category="uplink">
      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        {t('uplink.description')}
      </p>

      <div className="divide-y divide-[var(--border-subtle)]">
        <div className="space-y-1.5 pb-3">
          <FieldLabel htmlFor="uplink-endpoint">
            {t('uplink.endpoint')}
          </FieldLabel>
          <input
            id="uplink-endpoint"
            type="url"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={endpoint}
            onChange={(e) => {
              setEndpoint(e.target.value);
              setSaved(false);
            }}
            placeholder={t('uplink.endpointPlaceholder')}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5 py-3">
          <FieldLabel htmlFor="uplink-header-name">
            {t('uplink.headerName')}
          </FieldLabel>
          <input
            id="uplink-header-name"
            type="text"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={headerName}
            onChange={(e) => {
              setHeaderName(e.target.value);
              setSaved(false);
            }}
            placeholder={t('uplink.headerNamePlaceholder')}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5 py-3">
          <FieldLabel htmlFor="uplink-header-value">
            {t('uplink.headerValue')}
          </FieldLabel>
          <input
            id="uplink-header-value"
            type="text"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={headerValue}
            onChange={(e) => {
              setHeaderValue(e.target.value);
              setSaved(false);
            }}
            placeholder={t('uplink.headerValuePlaceholder')}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5 py-3">
          <ActionButton variant="primary" onClick={handleSave}>
            <Send className="h-4 w-4" />
            {t('uplink.save')}
          </ActionButton>
          {saved && <Notice tone="ok">{t('uplink.saved')}</Notice>}
        </div>

        <div className="pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
              {t('uplink.log')}
            </span>
            {log.length > 0 && (
              <button
                type="button"
                onClick={clearLog}
                title={t('uplink.clearLog')}
                aria-label={t('uplink.clearLog')}
                className="flex min-h-[32px] min-w-[32px] cursor-pointer items-center justify-center rounded-[6px] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {log.length === 0 ? (
            <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
              {t('uplink.logEmpty')}
            </p>
          ) : (
            <ul className="mt-1 divide-y divide-[var(--border-subtle)]">
              {log.map((entry) => (
                <li
                  key={entry.id}
                  className="py-2 font-mono text-[10px] leading-relaxed"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={
                        STATUS_CLASS[entry.status] ?? STATUS_CLASS.mock
                      }
                    >
                      {t(
                        STATUS_LABEL_KEY[entry.status] ?? 'uplink.status.mock'
                      )}
                    </span>
                    <span className="tabular-nums text-[var(--text-muted)]">
                      {formatDateTime(entry.at)}
                    </span>
                  </div>
                  <div className="mt-0.5 break-all text-[var(--text-secondary)]">
                    {t('uplink.payload')}: {entry.payload.wgs84}
                  </div>
                  <div className="break-all text-[var(--text-secondary)]">
                    MGRS: {entry.payload.mgrs}
                  </div>
                  <div className="mt-0.5 text-[var(--text-muted)]">
                    {entry.detail}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
