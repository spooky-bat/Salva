import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Prosty modal w stylu MapTextPanel: ciemny panel bez efektów GPU (bez
 * backdrop-blur), bez ramki, zaokrągleń i cienia. Brak przyciemniania tła;
 * tło wokół jest przezroczyste i zamyka modal kliknięciem. Renderowany ponad
 * wszystkimi warstwami aplikacji.
 */
export function MapTextModal({
  ariaLabel,
  onClose,
  children,
}: {
  ariaLabel: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-transparent p-4"
      onClick={onClose}
      data-map-text-modal-backdrop
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-map-text-modal
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto w-[min(280px,calc(100vw-32px))] rounded-none border border-[var(--border-hover)] bg-[var(--surface-primary)] px-2.5 py-2 font-mono text-[10px] leading-[1.55] text-[var(--text-primary)]"
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
