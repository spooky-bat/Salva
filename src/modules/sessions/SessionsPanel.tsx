import { Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useSessionsStore } from '@/lib/contracts/sessions';
import { formatDateTime } from '@/lib/geo/geometry';
import { cn } from '@/lib/cn';

/**
 * Szuflada sesji (otwierana logo S): licznik sesji strzelania, przycisk
 * „Nowa misja" oraz lista archiwalnych sesji z możliwością przełączenia.
 */
export function SessionsPanel() {
  const { t } = useI18n();
  const sessions = useSessionsStore((s) => s.sessions);
  const activeId = useSessionsStore((s) => s.activeId);
  const startNewSession = useSessionsStore((s) => s.startNewSession);
  const switchSession = useSessionsStore((s) => s.switchSession);

  const sorted = [...sessions].sort((a, b) => b.number - a.number);

  return (
    <div data-sessions-panel className="space-y-3">
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-primary)]">
            {t('sessions.countLabel')}
          </span>
          <span
            data-sessions-count
            className="font-mono text-[12px] tabular-nums text-[var(--text-primary)]"
          >
            {sessions.length}
          </span>
        </div>
        <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">
          {t('sessions.description')}
        </p>
      </div>

      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => startNewSession()}
          data-sessions-new
          className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 text-xs font-medium text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>{t('sessions.newMission')}</span>
        </button>
        <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">
          {t('sessions.newMissionHint')}
        </p>
      </div>

      <div className="space-y-1">
        <div className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
          {t('sessions.listLabel')}
        </div>
        <ul
          className="divide-y divide-[var(--border-subtle)]"
          data-sessions-list
        >
          {sorted.map((session) => {
            const active = session.id === activeId;
            return (
              <li key={session.id}>
                <button
                  type="button"
                  onClick={() => switchSession(session.id)}
                  aria-current={active ? 'true' : undefined}
                  data-session-id={session.id}
                  data-session-active={active ? 'true' : 'false'}
                  className={cn(
                    'flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] px-1.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                    active
                      ? 'bg-[var(--surface-hover)]'
                      : 'hover:bg-[var(--surface-hover)]'
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-medium text-[var(--text-primary)]">
                      {t('sessions.sessionLabel', { n: session.number })}
                    </span>
                    <span className="block truncate font-mono text-[10px] text-[var(--text-muted)]">
                      {formatDateTime(session.createdAt)}
                    </span>
                  </span>
                  {active && (
                    <span className="shrink-0 rounded-[4px] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-[var(--accent-primary)]">
                      {t('sessions.active')}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
