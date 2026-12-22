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
  /** Opcjonalny opis modułu (np. lista wyłączonych modułów w Ustawieniach). */
  descriptionKey?: MessageKey;
  icon: LucideIcon;
  order: number;
  /** Czy pokazać w lewym pasku (domyślnie: gdy moduł ma Panel). */
  rail?: boolean;
  /**
   * Dodatkowy stan aktywności ikony na pasku (np. trwały tryb modułu
   * niezależny od otwartej szuflady). Wywoływane jako hook wewnątrz elementu.
   */
  useRailActive?: () => boolean;
  /**
   * Własna obsługa kliknięcia ikony na pasku (zamiast domyślnego
   * przełączania szuflady). Pozwala shellowi nie znać szczegółów modułu.
   */
  onRailSelect?: () => void;
  /** Dodatkowa ikona/akcja na pasku bocznym (np. przywrócenie zamkniętej nakładki); może zwracać null. */
  RailExtra?: ComponentType;
  /** Główny komponent sceny (tylko map-core). */
  Stage?: ComponentType;
  /** Panel w szufladzie modułu. */
  Panel?: ComponentType;
  /** Nie pokazuj modułu na liście ukrytych modułów w Ustawieniach → Moduły. */
  hideInModulesList?: boolean;
  /**
   * Sekcja w Ustawieniach → Wygląd, rejestrowana przez moduł (np. opcje
   * wyglądu obszarów ostrzału). Znika razem z modułem.
   */
  AppearanceSection?: ComponentType;
  /**
   * Układ szuflady: domyślnie wąska jednokolumnowa; `two-column` daje szeroką
   * szufladę z nawigacją kategorii po lewej i treścią po prawej (panel
   * samodzielnie renderuje obie kolumny).
   */
  drawerLayout?: 'default' | 'two-column';
  /**
   * Szerokość szuflady w układzie `two-column`: `default` (560 px) albo
   * `compact` (węższa druga kolumna — minimum czytelności, np. Ostrzał).
   */
  drawerWidth?: 'default' | 'compact';
  /** Nakładka na mapę (rysuje warstwy GeoJSON; zwraca null lub HUD). */
  MapOverlay?: ComponentType;
  /** Komponent HUD przypięty do ekranu nad mapą. */
  Hud?: ComponentType;
  /** Przyciski/sterowanie modułu rysowane na mapie (np. tryb Ostrzał). */
  MapControls?: ComponentType;
}
