import { useMemo, useState } from 'react';
import { renderSVG } from 'uqr';
import { useI18n } from '@/lib/i18n';
import { loadStored, saveStored } from '@/lib/persist';
import { useUplinkStore } from '@/lib/contracts/uplink';
import { FieldLabel, inputClass } from '@/components/ui';

const STORAGE_KEY = 'salva.qr.config.v1';
const MAX_PAYLOAD_LENGTH = 2048;
const OPID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const RECEIVER_ID_RE = /^[a-z0-9._:-]{1,64}$/;

interface QrConfig {
  serverUrl: string;
  opID: string;
  receiverId: string;
  label: string;
}

function wsUrlFromEndpoint(endpoint: string): string {
  const trimmed = endpoint.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'https:') return `wss://${url.host}`;
    if (url.protocol === 'http:') return `ws://${url.host}`;
    if (url.protocol === 'wss:' || url.protocol === 'ws:') return url.origin;
    return '';
  } catch {
    return '';
  }
}

function validateServerUrl(value: string): 'ok' | 'invalid' | 'insecure' {
  try {
    const url = new URL(value);
    if (url.protocol !== 'wss:' && url.protocol !== 'ws:') return 'invalid';
    if (!url.hostname) return 'invalid';
    return url.protocol === 'ws:' ? 'insecure' : 'ok';
  } catch {
    return 'invalid';
  }
}

function loadQrConfig(defaults: QrConfig): QrConfig {
  const stored = loadStored<Partial<QrConfig>>(STORAGE_KEY, {});
  return {
    serverUrl:
      typeof stored?.serverUrl === 'string' ? stored.serverUrl : defaults.serverUrl,
    opID: typeof stored?.opID === 'string' ? stored.opID : defaults.opID,
    receiverId: typeof stored?.receiverId === 'string' ? stored.receiverId : '',
    label: typeof stored?.label === 'string' ? stored.label : '',
  };
}

/**
 * Kategoria Ustawień „Kod QR” — generator kodu QR konfiguracji Salva RX.
 * Format JSON wg FORMATY_QR.md: { serverUrl, opID, receiverId?, label? }.
 * Kodowanie UTF-8, korekcja błędów M, margines 4 moduły, ciemny na jasnym tle.
 */
export function QrSettingsCategory() {
  const { t } = useI18n();
  const uplinkConfig = useUplinkStore((s) => s.config);
  const [config, setConfig] = useState<QrConfig>(() =>
    loadQrConfig({
      serverUrl: wsUrlFromEndpoint(uplinkConfig.endpoint),
      opID: uplinkConfig.opID,
      receiverId: '',
      label: '',
    })
  );

  const update = (patch: Partial<QrConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveStored(STORAGE_KEY, next);
      return next;
    });
  };

  const serverUrl = config.serverUrl.trim();
  const opID = config.opID.trim();
  const receiverId = config.receiverId.trim();
  const label = config.label.trim();

  const serverUrlState = serverUrl ? validateServerUrl(serverUrl) : 'invalid';
  const errors: string[] = [];
  if (serverUrlState === 'invalid') errors.push(t('settings.qr.error.serverUrl'));
  if (!OPID_RE.test(opID)) errors.push(t('settings.qr.error.opID'));
  if (receiverId && !RECEIVER_ID_RE.test(receiverId)) {
    errors.push(t('settings.qr.error.receiverId'));
  }
  if (label.length > 32) errors.push(t('settings.qr.error.label'));

  const payload = useMemo(() => {
    if (errors.length > 0) return '';
    const data: Record<string, string> = { serverUrl, opID };
    if (receiverId) data.receiverId = receiverId;
    if (label) data.label = label;
    return JSON.stringify(data);
  }, [errors.length, serverUrl, opID, receiverId, label]);

  const tooLong = payload.length > MAX_PAYLOAD_LENGTH;
  const svg = useMemo(() => {
    if (!payload || tooLong) return '';
    try {
      return renderSVG(payload, {
        ecc: 'M',
        border: 4,
        pixelSize: 8,
        whiteColor: '#ffffff',
        blackColor: '#000000',
      });
    } catch {
      return '';
    }
  }, [payload, tooLong]);

  return (
    <div className="space-y-3" data-settings-category="qr">
      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        {t('settings.qr.description')}
      </p>

      <div className="divide-y divide-[var(--border-subtle)]">
        <div className="space-y-1.5 pb-3">
          <FieldLabel htmlFor="qr-server-url">
            {t('settings.qr.serverUrl')}
          </FieldLabel>
          <input
            id="qr-server-url"
            type="url"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={config.serverUrl}
            onChange={(e) => update({ serverUrl: e.target.value })}
            placeholder={t('settings.qr.serverUrlPlaceholder')}
            className={inputClass}
          />
          {serverUrlState === 'insecure' && (
            <p className="text-[10px] text-[var(--status-warning)]">
              {t('settings.qr.warn.ws')}
            </p>
          )}
        </div>

        <div className="space-y-1.5 py-3">
          <FieldLabel htmlFor="qr-op-id">
            {t('settings.qr.opID')}
          </FieldLabel>
          <input
            id="qr-op-id"
            type="text"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={config.opID}
            onChange={(e) => update({ opID: e.target.value })}
            placeholder={t('settings.qr.opIDPlaceholder')}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5 py-3">
          <FieldLabel htmlFor="qr-receiver-id">
            {t('settings.qr.receiverId')}
          </FieldLabel>
          <input
            id="qr-receiver-id"
            type="text"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={config.receiverId}
            onChange={(e) => update({ receiverId: e.target.value })}
            placeholder={t('settings.qr.receiverIdPlaceholder')}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5 py-3">
          <FieldLabel htmlFor="qr-label">
            {t('settings.qr.label')}
          </FieldLabel>
          <input
            id="qr-label"
            type="text"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={32}
            value={config.label}
            onChange={(e) => update({ label: e.target.value })}
            placeholder={t('settings.qr.labelPlaceholder')}
            className={inputClass}
          />
        </div>

        <div className="pt-3">
          {errors.length > 0 ? (
            <ul className="space-y-1 text-[11px]" data-qr-errors>
              {errors.map((message) => (
                <li key={message} className="text-[var(--status-blocked)]">
                  {message}
                </li>
              ))}
            </ul>
          ) : tooLong ? (
            <p className="text-[11px] text-[var(--status-blocked)]">
              {t('settings.qr.error.tooLong')}
            </p>
          ) : svg ? (
            <div className="space-y-2">
              <div
                data-qr-preview
                className="mx-auto w-full max-w-[260px] rounded-[6px] bg-white p-2 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
                // uqr generuje bezpieczny, deterministyczny SVG z payloadu
                dangerouslySetInnerHTML={{ __html: svg }}
              />
              <div className="space-y-1">
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  {t('settings.qr.payload')}
                </div>
                <code
                  data-qr-payload
                  className="block break-all rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] px-2 py-1.5 font-mono text-[10px] leading-relaxed text-[var(--text-secondary)]"
                >
                  {payload}
                </code>
              </div>
              <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">
                {t('settings.qr.hint')}
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-[var(--text-muted)]">
              {t('settings.qr.empty')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
