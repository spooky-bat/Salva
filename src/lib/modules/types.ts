import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { MessageKey } from '@/lib/i18n';

/**
 * Kontrakt modułu Salvy. Każdy moduł jest samodzielny i rejestruje się
 * wyłącznie tym manifestem — shell nie zna jego wnętrza.
 */
export interface SalvaModule {
  id: string;
  titleKey: MessageKey;
  descriptionKey?: MessageKey;
  icon: LucideIcon;
  order: number;
  /** Czy pokazać w lewym pasku (domyślnie: gdy moduł ma Panel). */
  rail?: boolean;
  /** Główny komponent sceny (tylko map-core). */
  Stage?: ComponentType;
  /** Panel w szufladzie modułu. */
  Panel?: ComponentType;
  /**
   * Układ szuflady: domyślnie wąska jednokolumnowa; `two-column` daje szeroką
   * szufladę z nawigacją kategorii po lewej i treścią po prawej (panel
   * samodzielnie renderuje obie kolumny).
   */
  drawerLayout?: 'default' | 'two-column';
  /** Nakładka na mapę (rysuje warstwy GeoJSON; zwraca null lub HUD). */
  MapOverlay?: ComponentType;
  /** Komponent HUD przypięty do ekranu nad mapą. */
  Hud?: ComponentType;
  /**
   * Nakładka renderowana na poziomie całego shella (nad szufladą modułów,
   * pod lewym paskiem) — np. podgląd menu kontekstowego.
   */
  RootOverlay?: ComponentType;
}
