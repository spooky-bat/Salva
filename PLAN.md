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
- Wskazywanie środka celu: tryb `center` — statyczny celownik w środku widoku, mapę przesuwa się pod spodem, wybór zatwierdza się przyciskiem „Zatwierdź” (dotknięcie mapy nie wybiera celu); pomiar i znaczniki nadal działają przez dotknięcie mapy (tryb `tap`). Poza obszarem zasięgu aktywnego środka celownik robi się czerwony z trójkątem „!”, a zatwierdzenie celu jest odrzucane (walidacja `validateCenter` w kontrakcie runtime mapy). Obszar = **koło rozrzutu** o promieniu rosnącym liniowo z odległością od stanowiska: `odległość × średni rozrzut środka ogniowego` (moździerz 3,5%, artyleria klasyczna 2,5%, artyleria rakietowa 2,0% zasięgu; `dispersionFraction` w `fireSupport.ts`). Od stanowiska do obu krawędzi obszaru na celu rysowany jest stożek rozrzutu (przełącznik „Linia stożka rozrzutu” w Ustawieniach → Ogólne).
- Styl koła: zielone, półprzezroczyste wypełnienie (widać mapę pod spodem) + przerywana obwódka; znacznik środka.
- Rodzaj wsparcia ogniowego: przełącznik na górze panelu Ostrzał (pod nagłówkiem) — **moździerz** (domyślnie), **artyleria klasyczna**, **artyleria rakietowa**. Każdy profil w `src/modules/ballistic/fireSupport.ts` ma własny zasięg minimalny, optymalny i maksymalny; odległość liczona jest od stanowiska do środka celu, a ostrzał poza zasięgiem jest blokowany z komunikatem.
- W trybie Ostrzał rysowany jest **pierścień zasięgu** wokół pozycji własnej (GPS albo ręczna lokalizacja mock): dwie ciemne linie (promień min i max) z półprzezroczystym wypełnieniem pierścienia; zmienia się na żywo z wyborem środka i pozycją. W Ustawieniach → Ogólne jest przełącznik **„Stała widoczność zasięgu rażenia”** (domyślnie włączony): gdy włączony, pierścień jest widoczny stale na mapie, gdy istnieje pozycja własna i wybrany środek ogniowy; po wyłączeniu — tylko w trybie Ostrzał. Rysunki obszaru celu i ostatniej salwy są widoczne tylko w trybie Ostrzał — wyjście z trybu czyści mapę, a rysunek ostatniej salwy nie wraca po ponownym wejściu (historia zostaje w panelu). Przy braku pozycji GPS panel Ostrzał pozwala ręcznie wskazać stanowisko na mapie (mock GPS, także bez internetu).
- Tryb Ostrzał (`src/lib/contracts/fireMode.ts`) jest **domyślny po uruchomieniu aplikacji** i niezależny od szuflady (`src/lib/contracts/shell.ts`): celownik i przyciski mapy są widoczne od startu; szufladę można zwinąć bez wyjścia z trybu; wyjście to **wyłącznie** X „Wyjdź z trybu ostrzału” na mapie. Ikona Ostrzał w pasku tylko otwiera/zwija panel (a po wyjściu X-em włącza tryb ponownie); ikona S, strzałka „Zwiń” i inne moduły nie wyłączają trybu. Na mapie (prawy górny róg, pole manifestu `MapControls`) są ikonowe przyciski „Oznacz” (celownik) i „Ostrzał” (bomba).
- Animacja toru pocisku (przełącznik „Animacja toru pocisku” w Ustawieniach → Ogólne, domyślnie włączony, `salva.appearance.v1`): punkt trafienia losowany od razu, lecz ukryty do uderzenia; po wirtualnym torze porusza się długa kreska zostawiająca przerywany ślad, z odliczaniem w panelu i przy przyciskach mapy (czas lotu z `projectileSpeedMps` profilu, 1,5–6 s). Wynik, historia i wysyłka powstają z chwilą uderzenia; strzał w trakcie lotu zablokowany; wyjście z trybu przerywa lot bez zapisu; wyłączenie animacji w trakcie lotu kończy go natychmiast; przy wyłączonej animacji linia i punkt trafienia pojawiają się od razu. Wizualna parabola na pionowej zasłonie nad torem (`FlightArcOverlay`) jest częścią tej animacji (gałąź `feature/parabola-3d`).
- Przycisk „Ostrzał” losuje punkt trafienia jednostajnie z wnętrza obszaru rozrzutu (gdy cel jest w zasięgu wybranego środka).
- Rysowana linia od pozycji użytkownika do wylosowanego punktu; odczyt: odległość, azymut, przewyższenie.
- **Bez symulacji toru parabolicznego** i **bez fizyki** na tym etapie — tylko geometria i losowanie punktu. Docelowo: elipsa rozrzutu (później), liczba pocisków w salwie, animacja/symulacja toru.

### Wysyłka (GPS relay — protokół OsmAnd /osmand)
- Konkretny kształt ramki GET nie jest jeszcze ustalony — serwer i protokół powstaną później (wysyłka w WGS84, dokładny punkt trafienia).
- `UplinkPort` (`src/lib/platform/web.ts`) wysyła po uderzeniu pocisku `GET <endpoint>?id=<trackerId>&lat=<lat>&lon=<lon>&time=<epoch s>` do serwera relay (np. `Node_GPS_Relay`, endpoint `/osmand`). Brak wymaganych nagłówków; przeglądarka używa `mode:'no-cors'` (serwer nie wysyła CORS). Kategoria Ustawień „Wysyłka”: endpoint, kod trackera (`id`), dziennik. Aplikacja mobilna musi być połączona WS i mieć zarejestrowany kod trackera — relay nie kolejkuje punktów.

## 3. Moduły (samodzielne, `src/modules/<id>/`)

1. `map-core` — mapa bazowa, OSM, Terrarium/DEM, hillshade, terrain 3D, gesty dotykowe.
2. `grids` — MGRS / UTM / WGS84: konwersje + nakładka siatek na mapie i odczyt współrzędnych.
3. `location` — GPS urządzenia (port), marker pozycji, dokładność, stanowisko.
4. `tools` — pomiar odległości, wysokość n.p.m., kątomierz, znaczniki/notatki.
5. `draw` — minimalne warstwy GeoJSON (zapis lokalny).
6. `ballistic` — obszar celu (zielone koło = rozrzut rosnący z odległością: odległość × średni rozrzut środka ogniowego; stożek od stanowiska do krawędzi obszaru), wskazywanie celu celownikiem (tryb `center`), losowanie punktu w obszarze rozrzutu, linia do celu, geometria, przycisk „Ostrzał”, log salw.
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
- [x] Adapter GET pod właściwy serwer — Salva Hit Relay (`salva-hit-relay/`, `/salva-hit`, `opID`, `hit_radius`, potwierdzenia `hit_ack`)
- [ ] Później: PMTiles/offline, elipsa rozrzutu, salwy, trajektoria (szczegóły dot. 3D — sekcja 6)

## 6. Pomysł na przyszłość — symulacja trajektorii 3D (odłożone)

Status: **pomysł zapisany; na gałęzi `feature/parabola-3d` (0.20.0) powstał lekki prototyp wizualny** — pionowa półprzezroczysta „zasłona” nad osią strzału z animowaną parabolą (SVG/DOM rzutowany przez `map.project`, `FlightArcOverlay`), bez prawdziwej balistyki. Prawdziwa symulacja fizyczna i rysowanie w 3D (deck.gl / custom WebGL layer) pozostają odłożone.

### Cel
Symulacja toru pocisku (balistyka) widoczna w rzucie 3D / izometrycznym na mapie z terenem: łuk od stanowiska do wylosowanego punktu trafienia, czas lotu, szczyt toru i odliczanie do uderzenia wynikające z modelu, a nie z prostego `odległość / prędkość` z klamrą 1,5–6 s.

### Co trzeba dołożyć
1. **Model balistyczny w czystym TS** (moduł `ballistic`, domena bez DOM):
   - prędkość początkowa, kąt podniesienia, grawitacja, opcjonalnie opór powietrza;
   - rozwiązanie strzału (firing solution): dla wybranego środka, pozycji i celu (z wysokościami z DEM) wyliczyć kąt podniesienia (niski/wysoki łuk), czas lotu, maksymalną wysokość i punkty toru `(lat, lon, wysokość)`;
   - parametry środków (np. prędkość) są już w `src/modules/ballistic/fireSupport.ts` — profil można rozszerzyć o dane balistyczne (prędkość, kąt, opór).
2. **Spójność z grą:** nadal losujemy punkt trafienia w kole celu, a tor liczymy właśnie do niego. Czas lotu i odliczanie pochodzą z fizyki. Wysokości: DEM (`queryTerrainElevation`) vs wysokość GPS/mocka — trzeba jawnie ustalić spójność.
3. **Rysowanie toru w 3D** — główny problem techniczny: MapLibre GL nie ma natywnej warstwy „linia w powietrzu” z wysokością; linie GeoJSON są układane po terenie. Opcje:
   - **deck.gl** (`MapboxOverlay` + `PathLayer`/`ArcLayer`) — najszybsze do efektu, ale duża zależność i trzeba sprawdzić wydajność na telefonie/WebView;
   - **własna warstwa WebGL / custom layer** w MapLibre — lżejsza, ale więcej pracy i ryzyka (teren, kamera, przesłanianie);
   - **obejście 2D**: animacja po ziemi jak teraz + boczny profil wysokości (przekrój toru) w panelu — bez prawdziwego 3D na mapie;
   - pseudo-3D przez rzutowanie punktów z wysokością na ekran — kruche przy pochyłej kamerze i terenie.

### Rekomendowana kolejność prac
1. **Fizyka + rozwiązanie strzału i próbkowanie toru 3D** (czysty TS, testy): kąt, czas lotu, wysokość szczytu, punkty toru; integracja z odliczaniem i animacją na ziemi (natychmiastowa wartość, niezależnie od renderera 3D).
2. **Krótki spike 3D**: jeden tor na MapLibre w widoku 3D (najpierw sprawdzić custom layer vs deck.gl), pomiar FPS na telefonie/tablecie, test z terenem i pochyleniem kamery; ocena czy tor nie wychodzi poza ekran przy dużych zasięgach (kamera/zoom).
3. **Decyzja**: czy 3D wchodzi do głównego widoku (tylko w trybie 3D czy zawsze), ewentualny przełącznik w Ustawieniach → Ogólne.

### Ryzyka
- waga PWA i wydajność na słabszych telefonach (szczególnie deck.gl / three.js),
- kompatybilność z MapLibre v6 i terenem 3D,
- spójność wysokości DEM vs GPS/mock,
- tor wychodzący poza ekran przy dużych zasięgach,
- to nadal symulacja, nie fizyka wojskowa — parametry należy oznaczyć jako robocze.

## 7a. Limity ognia per środek ogniowy (zapisane — do wdrożenia)

**Ustalenie:** każdemu środkowi ogniowemu przypiszemy w profilu (`fireSupport.ts`):
- **maksymalny ROF** (rate of fire, np. strzały/min albo odstęp między strzałami w s) — wpływa na cooldown i tempo strzelania,
- **jednostkę ognia na salwę** (liczbę pocisków/rakiet przypadającą na jedną salwę / jedno odpalenie).

Docelowo limity w `ballistic/store.ts` (oraz UI przycisku „Ostrzał”) mają wynikać z profilu danego środka ogniowego, a nie z jednej stałej globalnej (obecnie w 0.50.0: cooldown 1,5 s i maks. 4 pociski w locie). Wartości ROF i jednostki ognia dla moździerza, artylerii klasycznej, artylerii rakietowej i rakietowej manewrującej — do ustalenia przy wdrażaniu. Nadal obowiązuje ochrona serwera relay (limit 60 zgłoszeń/min na `opID:id`).

## 7. Poradnik użytkownika ze zrzutami ekranu (na koniec)

**Status: zaplanowane — do wykonania na końcu prac (gdy interfejs się ustabilizuje).**

Cel: przygotować pełnoprawny poradnik użytkownika Salvy z realnymi zrzutami ekranu zrobionymi w podglądzie przeglądarki (dev/preview), w widoku mobilnym (np. 390×844, ciemny motyw).

Plan wykonania:
1. Uruchomić aplikację lokalnie (`npm run dev` / `npm run preview`) i otworzyć podgląd w przeglądarce.
2. Przygotować stan przez `localStorage` i mock GPS (pozycja, środek ogniowy, cel w zasięgu / poza zasięgiem, skonfigurowana wysyłka) — po zrzutach przywrócić `localStorage`.
3. Zrobić zrzuty PNG m.in.:
   - splash screen (animacja rakiet, 3 s),
   - ekran celowania: celownik w zasięgu, celownik czerwony z „!” poza zasięgiem, podświetlony przycisk „Wskaż cel” (ciemnozielony), przycisk „Ostrzał” gotowy (ciemne tło + czerwona ramka/ikona), lot z licznikiem `0,00 s` i pulsującą rakietą,
   - tryb wskazywania celu (podpowiedź pod lewą linią celownika, „Zatwierdź” na pionowej linii, „Anuluj”),
   - ręczne ustawianie pozycji (przycisk strzałki obok GPS),
   - panel Ostrzał (środki ogniowe, obszar celu, stanowisko, wynik, historia salw),
   - nakładka „Ostatni ostrzał” po lewej stronie mapy (włączona i wyłączona),
   - Rejestr trafień (tabela z potwierdzeniami),
   - Ustawienia: Siatki, Ogólne, Wysyłka, Kod QR (wygenerowany kod), Wygląd, Moduły, Deweloperskie,
   - pasek boczny i karta współrzędnych/kompas z literą „N”.
4. Zapisać zrzuty w katalogu dokumentacji (np. `docs/poradnik/img/*.png`) i złożyć poradnik w Markdownie (kroki, opisy, zrzuty) — najpierw roboczo, docelowo `PORADNIK.md` lub `docs/poradnik/README.md`, z linkiem z `README.md`.
5. Ograniczenia do odnotowania w poradniku: zrzuty z podglądu (nie z fizycznego telefonu), mock GPS zamiast prawdziwego, ewentualne symulowane potwierdzenie wpisu w dzienniku/rejestrze trzeba opisać jako przykład; realne zdjęcia z drugiego telefonu (Salva RX) tylko jako uzupełnienie.
