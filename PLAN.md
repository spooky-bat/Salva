# Salva — PLAN

## 1. Cel aplikacji

Salva to prosty, mobilny symulator komputera balistycznego dla ćwiczeń wojskowych / MILSIM / ASG / LARP. Operator na urządzeniu mobilnym:

1. Widzi mapę z siatkami MGRS / UTM / WGS84 i własną pozycją GPS.
2. Wskazuje na mapie **obszar celu** (początkowo koło: środek + promień).
3. Uruchamia symulowany ostrzał: aplikacja **losuje punkt trafienia** z obszaru celu.
4. Rysuje linię od pozycji użytkownika do wylosowanego punktu i pokazuje geometrię (odległość, azymut, przewyższenie).
5. Wysyła informacje o punkcie (WGS84) zapytaniem GET na skonfigurowany endpoint serwera.

Drugą częścią systemu (poza tym repo) jest aplikacja mobilna odbierająca zdarzenia z serwera i informująca trafionych.

## 2. Ustalenia z użytkownikiem

- Mobile-only; jeden docelowy wygląd (ciemny motyw, wzorowany na mobilnym shellu Horyzontu).
- Stack: **Vite + React + TS + Tailwind v4 + MapLibre GL + Zustand + vite-plugin-pwa** dla instalowalnej PWA.
- Kod pisany z myślą o późniejszym opakowaniu Capacitorem/Tauri lub przepisaniu na natywny Android (porty platformy, domena w czystym TS).
- Język: tylko polski, ale wszystkie teksty przez i18n ze słownikiem PL gotowym do tłumaczeń.
- Wersjonowanie: jedno źródło prawdy w `CHANGELOG.md` (wersja + changelog po polsku), start od `0.1.0`.
- Zapis tylko lokalny (IndexedDB/localStorage); bez Google Drive i sync.

### Mapa
- MapLibre GL, kafle OSM raster (`tile.openstreetmap.org`), DEM Terrarium + hillshade + terrain 3D, przechył i obrót dotykiem.
- Siatki **MGRS, UTM, WGS84** widoczne automatycznie od startu (matematyka na wzór `Horyzont/lib/grid/`).
- PMTiles / offline kafle — późniejszy etap.
- PWA instalowalna od startu (manifest, ikony, service worker cache shella); kafle mapy na start online.

### GPS
- Pozycja urządzenia pobierana przez `navigator.geolocation.watchPosition` za portem platformy.
- Wyświetlana jako marker/znacznik pozycji z dokładnością; stanowisko strzelającego = pozycja GPS (z możliwością wskazania ręcznego, jeśli brak GPS).

### Narzędzia (minimum)
- Pomiar odległości, wysokość n.p.m. (z DEM), kątomierz, drobne znaczniki/notatki.
- Minimalny zapis warstw GeoJSON lokalnie.

### Obszar celu i ostrzał (pierwszy prototyp — bez fizyki)
- Wskazywanie środka celu: tryb `center` — statyczny celownik w środku widoku, mapę przesuwa się pod spodem, wybór zatwierdza się przyciskiem „Zatwierdź” (dotknięcie mapy nie wybiera celu); pomiar i znaczniki nadal działają przez dotknięcie mapy (tryb `tap`). Poza obszarem zasięgu aktywnego środka celownik robi się czerwony z trójkątem „!”, a zatwierdzenie celu jest odrzucane (walidacja `validateCenter` w kontrakcie runtime mapy). Obszar = **koło** o edytowalnym promieniu (domyślnie np. 100 m).
- Styl koła: zielone, półprzezroczyste wypełnienie (widać mapę pod spodem) + przerywana obwódka; znacznik środka.
- Rodzaj wsparcia ogniowego: przełącznik na górze panelu Ostrzał (pod nagłówkiem) — **moździerz** (domyślnie), **artyleria klasyczna**, **artyleria rakietowa**. Każdy profil w `src/modules/ballistic/fireSupport.ts` ma własny zasięg minimalny, optymalny i maksymalny; odległość liczona jest od stanowiska do środka celu, a ostrzał poza zasięgiem jest blokowany z komunikatem.
- W trybie Ostrzał rysowany jest **pierścień zasięgu** wokół pozycji własnej (GPS albo ręczna lokalizacja mock): dwie ciemne linie (promień min i max) z półprzezroczystym wypełnieniem pierścienia; zmienia się na żywo z wyborem środka i pozycją. W Ustawieniach → Ogólne jest przełącznik **„Stała widoczność zasięgu rażenia”** (domyślnie włączony): gdy włączony, pierścień jest widoczny stale na mapie, gdy istnieje pozycja własna i wybrany środek ogniowy; po wyłączeniu — tylko w trybie Ostrzał. Rysunki obszaru celu i ostatniej salwy są widoczne tylko w trybie Ostrzał — wyjście z trybu czyści mapę, a rysunek ostatniej salwy nie wraca po ponownym wejściu (historia zostaje w panelu). Przy braku pozycji GPS panel Ostrzał pozwala ręcznie wskazać stanowisko na mapie (mock GPS, także bez internetu).
- Tryb Ostrzał (`src/lib/contracts/fireMode.ts`) jest **domyślny po uruchomieniu aplikacji** i niezależny od szuflady (`src/lib/contracts/shell.ts`): celownik i przyciski mapy są widoczne od startu; szufladę można zwinąć bez wyjścia z trybu; wyjście to **wyłącznie** X „Wyjdź z trybu ostrzału” na mapie. Ikona Ostrzał w pasku tylko otwiera/zwija panel (a po wyjściu X-em włącza tryb ponownie); ikona S, strzałka „Zwiń” i inne moduły nie wyłączają trybu. Na mapie (prawy górny róg, pole manifestu `MapControls`) są ikonowe przyciski „Oznacz” (celownik) i „Ostrzał” (bomba).
- Animacja toru pocisku (przełącznik „Animacja toru pocisku” w Ustawieniach → Ogólne, domyślnie włączony, `salva.appearance.v1`): punkt trafienia losowany od razu, lecz ukryty do uderzenia; po wirtualnym torze porusza się długa kreska zostawiająca przerywany ślad, z odliczaniem w panelu i przy przyciskach mapy (czas lotu z `projectileSpeedMps` profilu, 1,5–6 s). Wynik, historia i wysyłka powstają z chwilą uderzenia; strzał w trakcie lotu zablokowany; wyjście z trybu przerywa lot bez zapisu; wyłączenie animacji w trakcie lotu kończy go natychmiast; przy wyłączonej animacji linia i punkt trafienia pojawiają się od razu.
- Przycisk „Ostrzał” losuje punkt trafienia jednostajnie z wnętrza koła (gdy cel jest w zasięgu wybranego środka).
- Rysowana linia od pozycji użytkownika do wylosowanego punktu; odczyt: odległość, azymut, przewyższenie.
- **Bez symulacji toru parabolicznego** i **bez fizyki** na tym etapie — tylko geometria i losowanie punktu. Docelowo: elipsa rozrzutu (później), liczba pocisków w salwie, animacja/symulacja toru.

### Wysyłka (protokół otwarty)
- Konkretny kształt ramki GET nie jest jeszcze ustalony — serwer i protokół powstaną później (wysyłka w WGS84, dokładny punkt trafienia).
- Na teraz: port `UplinkPort` + adapter-placeholder z lokalnym logiem oraz kategoria Ustawień „Wysyłka” (endpoint/nagłówek/dziennik). Konkretny adapter GET wpinamy po ustaleniu protokołu.

## 3. Moduły (samodzielne, `src/modules/<id>/`)

1. `map-core` — mapa bazowa, OSM, Terrarium/DEM, hillshade, terrain 3D, gesty dotykowe.
2. `grids` — MGRS / UTM / WGS84: konwersje + nakładka siatek na mapie i odczyt współrzędnych.
3. `location` — GPS urządzenia (port), marker pozycji, dokładność, stanowisko.
4. `tools` — pomiar odległości, wysokość n.p.m., kątomierz, znaczniki/notatki.
5. `draw` — minimalne warstwy GeoJSON (zapis lokalny).
6. `ballistic` — obszar celu (zielone koło), wskazywanie celu celownikiem (tryb `center`), losowanie punktu, linia do celu, geometria, przycisk „Ostrzał”, log salw.
7. `settings` — kategorie: Siatki (wybór i wygląd siatek), Ogólne (wersja, język, motyw), Wysyłka (endpoint, nagłówek, dziennik), Wygląd (wygląd celownika — podgląd i kolor), Deweloperskie (sloty paska/menu, podgląd menu kontekstowego, ręczna lokalizacja mock GPS).

Każdy moduł: `index.ts` z manifestem `SalvaModule` (`id`, `titleKey`, `icon`, `order`, `rail?`, `drawerLayout?`, `Stage?`, `Panel?`, `MapOverlay?`, `Hud?`, `MapControls?`), własny store, własne komponenty. Rejestr w `src/modules/registry.ts`. Moduły nie importują swojego wnętrza — korzystają wyłącznie z `src/lib/` (kontrakty, porty, i18n, runtime mapy). Elementy shella (pasek boczny, szuflada, pasek wskazywania, celownik środkowy, menu kontekstowe w wycinkach) żyją w `src/components/` i `src/lib/map/`.

## 4. Architektura

- `src/lib/location/` — neutralny bootstrap nasłuchu GPS (`startGpsWatch`), niezależny od modułu lokalizacji.
- `src/lib/platform/` — porty: `StoragePort`, `GeoPort`, `HttpPort`, `UplinkPort`, `ClockPort` + adaptery webowe.
- `src/lib/i18n/` — słownik PL (`pl.ts`) i struktura pod kolejne języki.
- `src/components/` — shell mobilny: boczny rail, szuflada panelu, pasek wskazywania, celownik środkowy, menu kontekstowe (wycinki koła), wspólne UI.
- `src/modules/` — moduły.
- `CHANGELOG.md` — źródło wersji (Vite `define` wstrzykuje wersję do UI; `package.json` synchronizowany skryptem).

## 5. Kamienie milowe

- [x] Repo + dokumentacja (`AGENTS.md`, `PLAN.md`, `CHANGELOG.md` 0.1.0)
- [x] Szkielet Vite/React/TS/Tailwind + shell mobilny + instalowalna PWA
- [x] Mapa + 3D teren + siatki MGRS/UTM/WGS84 + GPS
- [x] Narzędzia pomiarowe + minimalny GeoJSON
- [x] Obszar celu (koło) + losowanie punktu + linia + geometria + „Ostrzał” + mock uplink
- [ ] Adapter GET pod właściwy serwer (po ustaleniu protokołu)
- [ ] Później: PMTiles/offline, elipsa rozrzutu, salwy, trajektoria
