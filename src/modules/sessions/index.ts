import { History } from 'lucide-react';
import type { SalvaModule } from '@/lib/modules/types';
import { SessionsPanel } from './SessionsPanel';

/**
 * Moduł sesji strzelania (misji): ukryty z paska modułów, otwierany logo S.
 * Każda sesja ma własne dane misji i wysyłkę; ustawienia globalne wspólne.
 */
export const sessionsModule: SalvaModule = {
  id: 'sessions',
  titleKey: 'sessions.title',
  descriptionKey: 'sessions.description',
  icon: History,
  order: 55,
  rail: false,
  hideInModulesList: true,
  Panel: SessionsPanel,
};
