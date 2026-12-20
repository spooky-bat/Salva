/**
 * MapTextPanel — wspólny panel tekstowy wyświetlany na mapie.
 *
 * Ciemny, półprzezroczysty prostokąt: bez ramki, bez zaokrąglenia, bez cienia
 * (tylko tło `surface-primary/85` + `backdrop-blur-sm`), czcionka mono 10 px
 * z interlinią 1.55. Wewnątrz: etykiety `text-muted`, wartości `text-primary`
 * + `tabular-nums`.
 *
 * Używany w trzech miejscach:
 * - `GridHud` — karta współrzędnych (MGRS/UTM/WGS84 + wysokość),
 * - `LastSalvoOverlay` — nakładka „Ostatni ostrzał”,
 * - `MapHint` — podpowiedzi pod lewą linią celownika (pick-hint, brak GPS).
 */
export const MAP_TEXT_PANEL_CLASS =
  'border-0 bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] text-[var(--text-primary)] backdrop-blur-sm';
