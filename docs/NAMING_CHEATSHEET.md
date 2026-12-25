# Salva — ściągawka: jak obecnie nazywane są rzeczy w kodzie

> **Status:** to jest **opis stanu faktycznego** (stan na 2026-12-25, gałąź `feature/uplink-post`), a nie nowa norma ani zatwierdzona konwencja. Powstało z przeglądu `src/` i ma pokazać, jakie wzorce już istnieją, gdzie się rozjeżdżają i skąd w praktyce brały się nazwy.

## 1. Język nazw

- **Identyfikatory w kodzie są po angielsku**, bez polskich znaków: `useObserversStore`, `fireAreaGroupColor`, `confirmAzimuth`, `pendingAdd`.
- **Polski jest w:** komentarzach, tekstach UI (przez `i18n/pl.ts`), nazwach widocznych dla użytkownika, dokumentacji, commitach (np. `feat(sessions): add shooting missions...`).
- Nie ma automatycznej kontroli nazw (lint/reguła). Nazwy są wybierane ręcznie podczas pisania kodu.

## 2. Pliki i katalogi

| Rodzaj | Wzorzec | Przykłady |
|---|---|---|
| Moduły (katalogi) | `kebab-case` | `map-core`, `fire-areas`, `offline-map`, `hits`, `sessions` |
| Katalogi `lib/` | `kebab-case` / proste angielskie | `lib/contracts`, `lib/map`, `lib/geo`, `lib/platform` |
| Komponenty React | `PascalCase.tsx` | `MapStage.tsx`, `FireAreasPanel.tsx`, `ObserversOverlay.tsx`, `SessionsPanel.tsx` |
| Store’y i czysta logika modułu | `camelCase.ts` | `store.ts`, `tileMath.ts`, `rectPick.ts`, `fireSupport.ts`, `useFlightRemaining.ts` |
| Kontrakty `lib/contracts` | `camelCase.ts` | `appearance.ts`, `cursor.ts`, `offlineMap.ts`, `sessions.ts`, `uplink.ts` |
| Helpery `lib/` | `camelCase.ts` | `persist.ts`, `cn.ts`, `id.ts`, `geometry.ts`, `mapStyles.ts` |
| Manifest / wejście modułu | zawsze `index.ts` | `modules/fire-areas/index.ts`, `modules/sessions/index.ts` |

Nazwy plików **nie niosą prefiksu modułu** wewnątrz modułu (`store.ts`, `index.ts`, `types.ts` są identyczne w kilku miejscach — kontekst to katalog modułu).

## 3. Komponenty i hooki

- Komponent: `PascalCase`, rzeczownik opisujący rolę; często z sufiksem roli:
  - `Panel` — zawartość szuflady (`ObserversPanel`, `FireAreasPanel`, `SessionsPanel`),
  - `Overlay` — nakładka na mapę (`BallisticOverlay`, `OfflineMapOverlay`),
  - `MapControls` — kontrolki na mapie (`ObserversMapControls`, `LocationMapControls`),
  - `Dialog`, `Section`, `Category`, `Button`, `Readout`, `RailButton`, `Host`, `Stage`.
- Hooki: `use + Nazwa` (`useI18n`, `useFlightRemaining`, `useMapRuntime`).
- Store’y Zustanda: **`use + Domena + Store`** (`useAppearanceStore`, `useObserversStore`, `useUplinkStore`, `useSessionsStore`, `useFireAreasStore`, `useOfflineMapStore`). Typ stanu zwykle `XState`, np. `AppearanceState`, `ObserversState`, `UplinkState`.
- Propsy komponentów: `onX` dla callbacków (`onClose`, `onChange`, `onSelect`), zwykłe rzeczowniki dla danych (`areas`, `activeGroup`, `observerId`).
- Funkcje obsługi zdarzeń wewnątrz komponentów: `handleX` (`handleSelect`, `handleDownload`, `handleDelete`, `handleToggleTilt`, `handleConfirm`).

## 4. Funkcje i zmienne

- Zmienne i funkcje: `camelCase`.
- Funkcje zwykle zaczynają się od **czasownika**:

| Prefiks | Znaczenie | Przykłady |
|---|---|---|
| `get` | odczyt wartości / obiektu | `getMapCenter`, `getViewport`, `getRawMap`, `getActiveSessionId` |
| `set` | ustawienie wartości / stanu | `setMapAnchor`, `setCursorSession`, `setActiveObserver`, `setJob` |
| `load` / `save` | odczyt/zapis lokalny | `loadStored`, `saveStored`, `loadSessionStored`, `saveSessionStored` |
| `is` / `has` / `can` | pytanie o stan | `isMapStyleId`, `hasImage` (MapLibre), `canMarkPick` |
| `add` / `remove` / `delete` / `clear` | operacje na kolekcji/zasobie | `addArea`, `removeArea`, `deleteObserver`, `clearLog`, `removeSource` |
| `start` / `cancel` / `confirm` | cykl życia sesji/trybu | `startAddObserver`, `cancelAzimuth`, `confirmCursor`, `startNewSession` |
| `open` / `close` / `toggle` | UI / tryby | `openDrawer`, `closeDrawer`, `toggleDrawer`, `toggleDensity` |
| `apply` / `upsert` / `reset` / `refresh` | operacje pomocnicze | `applyMapStyle`, `upsertGeoJsonSource`, `resetMapView`, `refreshCursorValidity` |
| `create` / `build` | budowa obiektu/URL/ciała | `createHitHandler`, `buildUplinkBody`, `buildBaseStyle` |
| `format` / `normalize` / `clamp` / `parse` | przekształcenia danych | `formatMgrs`, `normalizeDeg`, `clampRangeDimPercent` |
| `set...Probe` / `set...Handler` / `request...` | rejestracja mostków między modułami | `setObserverAzimuthMenuProbe`, `setObserverAnchorHandler`, `requestObserverAzimuth` |

- Stałe: `UPPER_SNAKE_CASE` (`RANGE_DIM_PERCENT_MAX`, `DEFAULT_MAP_CENTER`, `OFFLINE_OSM_CACHE_NAME`, `FIRE_AREA_GROUP_COLORS`).
- Typy/interfejsy: `PascalCase` (`AppearanceState`, `MapViewport`, `OfflineMapArea`, `SessionMeta`, `UplinkLogEntry`).
- Propsy komponentów: nazwa + `Props` (`SalvaFeatureProps`).
- Booleany w stanie bywają bez prefiksu (`ready`, `tilted`, `pendingAdd`, `showSplash`, `rapidFireEnabled`, `mapPerformanceMode`, `azimuthMils`, `anchorAimToLocation`) — nie ma jednej reguły.
- Zmienne lokalne krótkie i typowe: `e`, `el`, `id`, `map`, `i`, `a`, `b`, `next`, `current`, `value`, `item`, `x`, `y`.
- Skróty domenowe/techniczne: `MGRS`, `UTM`, `WGS84`, `GPS`, `DEM`, `OSM`, `PWA`, `MIL` (miliradiany), `FO` (forward observer), `i18n`, `ui`, `id`, `url`, `ws`, `wss`.

## 5. Identyfikatory „techniczne” (nie nazwy w kodzie, ale też mają wzorce)

- Klucze `localStorage`: **`salva.<obszar>.v<n>`**, np. `salva.appearance.v1`, `salva.observers.v1`, `salva.fire-areas.v1`, `salva.uplink.config.v1`, `salva.sessions.v1`. Dane misji w sesji: `salva.session.<sessionId>.<klucz>`.
- Klucze i18n: **`<obszar>.<camelCase>`**, np. `fireAreas.add`, `observers.title`, `settings.category.offline`, `uplink.downloadError`; czasem zagnieżdżone (`ballistic.resultTitle`).
- Atrybuty testowe/DOM: **`data-<obszar>-<rzecz>`** w `kebab-case`, np. `data-fire-areas-panel`, `data-offline-area-download`, `data-session-id`, `data-map-pitch3d`.
- Identyfikatory źródłosłów/warstw MapLibre: `salva-fire-areas`, `salva-fire-areas-outline`, `salva-fire-areas-dots-*`, `osm`, `osm-tiles`, `terrarium`, `terrarium-terrain`.
- Identyfikatory sesji kursora: `ballistic`, `fire-areas`, `offline-map-rect`, `location-manual-position`, `observers`.
- Nazwy portów platformy: `StoragePort`, `GeoPort`, `HttpPort`, `UplinkPort`, `UplinkAckPort`, `ClockPort` (`XPort`).
- Nazwy modułów w rejestrze: `map-core`, `ballistic`, `fire-areas`, `observers`, `offline-map`, `sessions`, `hits`, `settings`, `grids`, `location`, `tools`, `draw`.

## 6. Słownik domenowy: co jest czym (i gdzie się rozjeżdża)

| Pojęcie w UI / po polsku | Nazwa w kodzie | Uwagi |
|---|---|---|
| Ostrzał / ostrzał | `ballistic` | moduł `ballistic`, tryb `fireMode` (`useFireModeStore`), akcja `fire` |
| Obszary ostrzału | `fireAreas` / `fire-areas` | osobny moduł `fire-areas` (`useFireAreasStore`), nie mylić z `fireMode` |
| Środek ogniowy | `fireSupport` | `FireSupportId`, `DEFAULT_FIRE_SUPPORT` |
| Cel / obszar celu | `target` | `TargetCenter`, `setTarget`, `hideTargetArea` |
| Salwa / ostrzał (wynik) | `salvo` | `SalvoResult`, `salvos`, `LastSalvoOverlay` |
| Trafienie | `hit` / `salvo` | w kontekście wysyłki `hit`, `hitId`, `hit_ack`; w module Ostrzał `salvo` |
| Rejestr trafień | `hits` | moduł `hits`, `HitsPanel` |
| Wysyłka | `uplink` | `UplinkPort`, `useUplinkStore`, `submitSalvo`, `UplinkLogEntry` |
| Obserwator | `observer` | `Observer`, `ObserversOverlay`, `FO` w UI |
| Azymut obserwacji | `azimuth` / `azimuthMode` | `startAzimuth`, `confirmAzimuth`, `setManualAzimuth` |
| Mapa offline | `offlineMap` / `offline-map` | `useOfflineMapStore`, `offlineTiles.ts`, `OfflineMapSettingsCategory` |
| Sesja strzelania / misja | `session` + UI „sesja”/„misja” | kod: `useSessionsStore`, `startNewSession`, `session-1`; UI: „Nowa misja”, „Sesje” |
| Siatka naprowadzania | `guidanceGrid` / `grid` | w `observers/ObserversOverlay.tsx`; nie mylić z modułem `grids` (MGRS/UTM/WGS84) |
| Warstwy GeoJSON | `geojson` / `draw` | kontrakt `geojson.ts`, moduł `draw` |

## 7. Jak w praktyce powstawały te nazwy

1. **Naśladownictwo sąsiedniego kodu** — nowy plik w module dostawał nazwę i sufiksy jak istniejące (`ObserversPanel` → `SessionsPanel`, `useFireAreasStore` → `useOfflineMapStore`).
2. **Tłumaczenie pojęcia domenowego na angielski** — „wysyłka” → `uplink`, „środek ogniowy” → `fireSupport`, „trafienie” → `hit`, „obszar ostrzału” → `fireArea`, „salwa” → `salvo`.
3. **Dobieranie prefiksu czasownikowego wg typowego wzorca TS/React** (`get/set/load/save/add/remove/build/apply/...`) i sufiksów ról (`Store`, `Panel`, `Overlay`, `MapControls`, `State`, `Props`).
4. **Skróty dla rzeczy lokalnych lub oczywistych w kontekście** (`t`, `cn`, `el`, `map`, `i`, `value`, `item`).
5. **Bez globalnego słownika i bez pilnowania spójności** — stąd różne warianty tego samego pojęcia (`session` vs „misja”, `ballistic` vs „ostrzał”, `fireMode` vs `fire-areas`, `hits` vs `salvos`), mieszanka stylów booleanów i różne czasowniki dla podobnych akcji (`remove` vs `delete`, `set` vs `apply`).

## 8. Gdzie obecnie jest największy chaos

- **Nazwy plików bez kontekstu** (`store.ts`, `index.ts`, `types.ts`, `api.ts`, `runtime.ts`) — poza katalogiem nie mówią nic.
- **Dwa różne „fire”** (`fireMode` — tryb ostrzału; `fire-areas` — obszary ostrzału; `fireSupport` — środek ogniowy) i **`ballistic`** na Ostrzał.
- **`salvo` vs `hit`** — w kodzie Ostrzału wynik to `salvo`, w wysyłce `hit`; w UI „trafienie”.
- **`session` vs „misja”** — w kodzie sesja, w UI „Nowa misja”/„Sesje”.
- **`uplink`** jako nazwa „wysyłki” — czytelne dla osób znających termin, nieoczywiste dla reszty.
- **Niespójne booleany** (`is...` tylko czasem; `pendingAdd`, `ready`, `tilted`, `show...`, `hide...`, `...Enabled`).
- **Generyczne nazwy lokalne** (`data`, `item`, `value`, `handler`, `next`, `current`) — w małym zasięgu są w porządku, ale w dłuższych funkcjach potrafią zaciemniać.
- **Brak znacznika „to kod Salvy”** w nazwach ogólnych helperów (`loadStored`, `formatDateTime`, `fitBounds`, `flyTo`) — od biblioteki odróżnia je dopiero ścieżka importu/typ.

## 9. Szybkie wyszukiwanie w kodzie

- Store domeny: `rg "use.*Store" src/lib/contracts src/modules`
- Komponenty modułu: `rg "export function" src/modules/<moduł>`
- Akcje store’a: `rg "(set|add|remove|delete|clear|start|cancel|confirm|toggle)[A-Z]" src/modules`
- Klucze zapisu: `rg "salva\." src`
- Teksty UI: `rg "t\('" src`
- Atrybuty testowe: `rg "data-[a-z-]+" src`

---
*Jeżeli powstanie zatwierdzony słownik/konwencja, ten plik może zostać zastąpiony przez `NAMING.md`; na razie opisuje tylko to, co faktycznie jest w kodzie.*
