# Salva — zasady rozwoju i schemat budowy

Dokument dla każdego, kto dodaje funkcję lub moduł. Obowiązuje razem z `AGENTS.md` (wersjonowanie, modularność, i18n) i `PLAN.md` (specyfikacja). Ma być krótki: zasady + schemat + checklisty.

## 1. Schemat warstw

```
src/
├─ App.tsx                 # shell: składa paski, szufladę, mapę, HUD-y i kontrolki z rejestru
├─ components/             # shell i wspólne UI (LeftRail, ModuleDrawer, PickBanner, AzimuthScale, ui/)
├─ lib/                    # wspólne, NIE zna modułów
│  ├─ contracts/           # publiczne kontrakty domenowe (zustand + typy + zapis)
│  ├─ map/
│  │  ├─ instance.ts       # surowa instancja MapLibre — tylko lib/map i map-core
│  │  ├─ api.ts            # fasada mapy dla modułów (warstwy, źródła, kamera, projekcja, elewacja, zdarzenia)
│  │  ├─ runtime.ts        # stan mapy dla UI: ready, center, centerElevM, bearing, wskazywanie (bez `map`)
│  │  └─ layers.ts         # buildBaseStyle() (styl bazowy dla map-core)
│  ├─ platform/            # porty (ports.ts) + adapter webowy (web.ts)
│  ├─ geo/                 # czysta geometria i formaty współrzędnych
│  ├─ i18n/                # słownik pl.ts (wszystkie teksty UI)
│  └─ persist.ts, id.ts    # zapis lokalny przez platform.storage, identyfikatory
└─ modules/<id>/           # samodzielne moduły: manifest index.ts + store + UI + nakładki
   ├─ map-core/            # jedyny właściciel instancji MapLibre (Stage)
   ├─ grids/               # siatki, HUD współrzędnych, kompas
   ├─ location/            # GPS, mock GPS
   ├─ ballistic/           # Ostrzał: rozrzut, lot, parabola, salwy, nakładka „Ostatni ostrzał” + RailExtra
   ├─ hits/                # Rejestr trafień (tabela trafień i potwierdzeń)
   ├─ tools/               # pomiar, znaczniki (rail: false)
   ├─ draw/                # warstwy GeoJSON (rail: false)
   └─ settings/            # kategorie ustawień (siatki, ogólne, wysyłka, kod QR, wygląd, moduły, dev)
```

Rejestr modułów: `src/modules/registry.ts` (jedyny punkt dodania/usunięcia modułu).

## 2. Zasady

1. **Moduł nie importuje innego modułu.** Komunikacja wyłącznie przez `src/lib/contracts/*` (np. `appearance`, `location`, `grids`, `shell`, `fireMode`) lub `lib/geo`, `lib/i18n`, `components/ui`.
2. **Moduł nie dotyka MapLibre.** Poza `map-core` obowiązuje zakaz importu `maplibre-gl`, `@/lib/map/instance` i `@/lib/map/layers`. Do mapy służą tylko:
   - `@/lib/map/api` — operacje (warstwy, źródła, kamera, projekcja, elewacja, zdarzenia widoku),
   - `@/lib/map/runtime` — stan gotowości i odczytowe wartości (`ready`, `center`, `centerElevM`, `bearing`, wskazywanie).
   Surowa instancja `MapLibreMap` nie może pojawiać się w typach publicznych modułów ani w kontraktach.
3. **`map-core` jest jedynym adapterem mapy.** Tworzy mapę, rejestruje ją przez `setMapInstance(map)` i zdejmuje przy demontażu. Style i konfiguracja MapLibre żyją w `lib/map/layers.ts` / `map-core`; `buildBaseStyle({ performanceMode })` pomija DEM/hillshade w trybie oszczędnym, a `applyDemStyle(map, enabled)` przełącza je na żywo (tryb z kontraktu `appearance.mapPerformanceMode`).
4. **Warstwy i źródła mapy są własnością modułu.** Prefiks ID: `salva-<moduł>-...`. Dodawanie i sprzątanie w `useEffect` zależnym od `ready`; na końcu `removeLayer` / `removeSource`. Moduł nie usuwa źródeł innego modułu.
5. **Nowa operacja mapy = nowa funkcja w `lib/map/api.ts`.** Jeśli moduł potrzebuje czegoś, czego fasada nie ma, dodajemy funkcję operującą na `lat/lon`, ID lub `MapLayerSpec` — nie eksportujemy `MapLibreMap`.
6. **Shell jest generyczny.** `App.tsx` i `LeftRail.tsx` nie znają ID modułów ani ich store'ów. Dodatkowe zachowanie ikony (np. trwały tryb Ostrzał) opisuje manifest `SalvaModule`: `useRailActive()`, `onRailSelect()`, `RailExtra` (dodatkowa ikona/akcja na dole paska) oraz `rail: false` (moduł ukryty w menu — rejestr publikuje go przez kontrakt `lib/contracts/hiddenModules`, a Ustawienia → Moduły czytają ten kontrakt; moduł nie importuje rejestru).
7. **Domena w czystym TS.** Store'y i logika modułów nie używają DOM ani `localStorage`; czas przez `platform.clock.now()`, zapis przez `platform.storage` / `lib/persist`. `requestAnimationFrame` w overlayach i komponentach UI jest dopuszczalny (warstwa prezentacji).
8. **UI:** mobile-first, tylko ciemny motyw, tokeny z `styles/globals.css`, wszystkie teksty przez `i18n` (`t('...')`), listy ustawień płaskie (`divide-y`, bez kartek wokół opcji).
9. **Zapis lokalny:** klucze `salva.<obszar>.vN`. Każde nowe pole odczytu jest walidowane i ma wartość domyślną (stare zapisy muszą działać bez migracji).
10. **Wersjonowanie:** `CHANGELOG.md` to jedyne źródło wersji (PL). Każda zmiana funkcjonalna = wpis + bump + `npm run version:sync`. Commit lokalny; `git push` wykonuje ręcznie użytkownik.
11. **Zero zaślepek.** Brak kodu „na przyszłość” bez realnej funkcji. Nowe zachowanie użytkownika, które może przeszkadzać, dostaje przełącznik w Ustawieniach (najczęściej `appearance`).
12. **Przed commitem:** `npm run typecheck`, `npm run build`, test w przeglądarce z przywróceniem `localStorage`. Większe zmiany przechodzą przez szybki przegląd `explore`.

## 3. Przepływ danych (skrót)

```
UI modułu / komponent
   ├─ czyta i pisze własny store (zustand) ──► lib/persist (localStorage)
   ├─ czyta wspólne kontrakty (appearance, location, shell, ...)
   ├─ woła lib/map/api (warstwy, kamera, projekcja, elewacja)
   └─ reaguje na lib/map/runtime (ready, center, bearing, aktywny pick)
```

- **Tryb wskazywania:** `lib/map/runtime` (`setPickHandler` / `confirmActivePick` / `cancelActivePick`), picki `tap` i `center`.
- **Mapa:** `map-core/MapStage` tworzy MapLibre → `setMapInstance` → `setMapReady(true)`; moduły w efektach zależnych od `ready` dodają swoje źródła/warstwy przez `lib/map/api`.

## 4. Checklisty

### Nowy moduł
- [ ] `src/modules/<id>/index.ts` z manifestem `SalvaModule` (`id`, `titleKey`, opcjonalnie `descriptionKey`, `icon`, `order`, `rail`, `Panel`, `MapOverlay`, `Hud`, `MapControls`, `RailExtra`, `useRailActive`, `onRailSelect`).
- [ ] Własny store/logika w katalogu modułu (bez importów z innych modułów).
- [ ] Klucze i18n w `lib/i18n/pl.ts`; przy stałym trybie — hooki manifestu zamiast zmian w `App.tsx`.
- [ ] Wpis w `modules/registry.ts`.
- [ ] Efekty mapowe: `ready` + `lib/map/api` + sprzątanie warstw/źródeł.

### Nowa nakładka / warstwa mapy
- [ ] `const LAYERS: MapLayerSpec[]` lokalnie w module; źródła `salva-<moduł>-...`.
- [ ] `upsertGeoJsonSource` / `addLayerIfMissing` w efekcie `[ready]`; cleanup `removeLayer` / `removeSource`.
- [ ] Kolory/opcje z kontraktu (`appearance`) zamiast stałych w module, jeśli mają być konfigurowalne.

### Nowa operacja na mapie
- [ ] Funkcja w `lib/map/api.ts` (przyjmuje `lat/lon`, ID, bounds lub `MapLayerSpec`; zwraca dane proste, nie `MapLibreMap`).
- [ ] Brak importu `maplibre-gl` w module; ewentualny typ `MapLayerSpec`.

### Nowy port platformy
- [ ] Interfejs w `lib/platform/ports.ts`, adapter w `lib/platform/web.ts`, eksport w `lib/platform/index.ts`.
- [ ] Moduł korzysta z `platform.<port>`, nie z API przeglądarki.

### Nowy przełącznik w Ustawieniach
- [ ] Pole w kontrakcie (`appearance` lub właściwym) + walidacja przy odczycie + domyślna wartość + setter zapisujący cały obiekt.
- [ ] `ToggleRow` w płaskiej liście kategorii (bez dodatkowych kartek); teksty w `pl.ts`.

## 5. Znane wyjątki (dług techniczny)

- `modules/map-core/MapStage.tsx` — jedyny moduł z `maplibre-gl`; używa też `window.location.origin`, `performance.now()` i `ResizeObserver` (adapter warstwy mapy).
- `requestAnimationFrame` / `cancelAnimationFrame` w overlayach i UI (animacje prezentacyjne).
- `modules/ballistic/useFlightRemaining.ts` — `window.setInterval` (docelowo port timera).
- `modules/draw/DrawPanel.tsx` — eksport pliku: `Blob`, `URL.createObjectURL`, `<a download>` oraz `new Date()` (docelowo port zegara).
- `lib/map/runtime.ts` — `setMapInstance(map: MapLibreMap | null)` typ-level dla `map-core`; poza tym runtime nie udostępnia surowej mapy.
- `lib/contracts/fireMode.ts` — kontrakt specyficzny dla modułu `ballistic`; importuje go już tylko ten moduł (shell jest niezależny).
