# Salva — dziennik zmian

Aktualna wersja: 0.56.0

> Ten plik jest jedynym źródłem prawdy dla numeru wersji i changelogu.
> Changelog prowadzimy wyłącznie po polsku. Numery zgodne z semver (0.x).

## [0.56.0] — 2026-12-21 (gałąź `main`)

### Dodano
- **Stały kursor (celownik) aplikacji** — `lib/contracts/cursor.ts` + `CursorLayer`/`CursorBanner` w shellu: widoczny zawsze (także poza trybem Ostrzał), sesje kursora (`setCursorSession`/`confirmCursor`/`cancelCursor`) zastąpiły stary mechanizm picków; usunięto tryb `tap` (wybór tylko środkiem widoku).
- **Moduł „Obszary ostrzału”** (`src/modules/fire-areas/`): dwukolumnowa szuflada (grupy 1..N + „+”, lista obszarów + „Dodaj obszar”), obszary na mapie (aktywna grupa kolorowa, pozostałe szare), dodawanie przez „+” i kursor z podglądem okręgu oraz regulacją promienia (100–2000 m, krok 100 m, start 300 m), centrowanie na obszarze po kliknięciu, long press/PPM → zmiana nazwy lub usunięcie, grupy z usuwaniem (także ostatniej) i zapisem lokalnym.
- **Moduł „Obserwatorzy”** (`src/modules/observers/`): lista wielu obserwatorów (aktywny wyróżniony na mapie), dodawanie pozycji kursorem, centrowanie mapy po wyborze z listy, zmiana nazwy/usunięcie (long press / PPM), zapis lokalny.
- **Azymut obserwacji**:
  - menu kontekstowe obserwatora w v3 (menu v3 jest teraz domyślne; przełącznik wersji w Deweloperskich zostaje): ćwiartka 1 = „Azymut obserwacji”, pozostałe nieaktywne; otwieranie PPM lub long-pressem, gdy celownik jest nad obserwatorem,
  - tryb wyznaczania azymutu: półprosta od obserwatora przez punkt celu, kątomierz o stałej średnicy 25% wysokości okna z etykietami kątów wewnątrz (stopnie lub miliradiany bez „mrad”), główna skala azymutu pokazuje bieżący azymut obserwator→celownik,
  - **siatka naprowadzania 1 km × 1 km** (komórki 100 m) obrócona wg azymutu, wyśrodkowana na punkcie celu, z 20 etykietami `100..500` w czterech kierunkach perspektywy obserwatora,
  - ręczny wpis **azymutu** (aktualna jednostka) i **odległości** (m) w pasku trybu; przesunięcie mapy wraca do wyznaczania celownikiem; edycja startuje z zapisanego azymutu i odległości; zapis po „Zatwierdź”.
- **Ustawienia → Ogólne:** przełącznik „Azymut w miliradianach (NATO)” (6400 mil = 360°), globalnie dla skali, Ostrzału, Narzędzi i obserwatorów.
- **Menu kontekstowe v3 jako domyślne** (`contextMenuVersion: 'v3'`).
- **Poprawki**: karta „Ostatni ostrzał” i przycisk przywracania tylko w trybie Ostrzał i bezpośrednio po wykonanym strzale; próg drobnej siatki MGRS/UTM wg 90% krótszego boku mapy (z poprawką kafli 512 px); węższa kolumna kategorii Ustawień (112/124 px) i wspólna szerokość szuflad 420 px od 768 px; granica 45% dla paska + szuflady w telefonie poziomym.

## [0.55.3] — 2026-12-20 (gałąź `feature/context-menu-v2-mockup`)

### Poprawiono / eksperymenty
- **Menu kontekstowe — wybór wersji w Ustawienia → Deweloperskie** (`contextMenuVersion: 'v1' | 'v2' | 'v3'`): v1 — pierścieniowe 6×4 w punkcie kliknięcia; v2 — płaskie, niezaokrąglone kafelki 2×2 z numerami 1–4 i pionowa kolumna pomocnicza 44×44 na krzyżu; v3 — pierścieniowe na krzyżu z 4 wycinkami W1 w ćwiartkach.
- **Brak przyciemniania tła** przy otwartym menu kontekstowym (v1 i v2) — przezroczysta warstwa zamykająca kliknięciem poza menu.
- **v3 — szczegóły**:
  - krawędzie wycinków W1 pionowe/poziome, równoległe do linii krzyża, odsunięte o 10 px od każdej osi (jak `MapHint`),
  - brak środkowego X/okręgu i górnej podpowiedzi; krzyż pozostaje widoczny,
  - drugi pierścień W2 z różną liczbą opcji na ćwiartkę: lewo-góra 2, prawo-góra 3, prawo-dół 4, lewo-dół 0 („Brak opcji”),
  - stały slot 30° na opcję W2 (do 12 wokół pierścienia), grupa wyśrodkowana na promieniu ćwiartki, opcje przechodzą na sąsiednie ćwiartki; przerwy 10 px wzdłuż promieni przez środek, skrajne krawędzie 10 px od promienia granicznego,
  - aktywacja ćwiartki przez tap/click lub swipe od krzyża; ponowny klik zamyka opcje,
  - stabilne centrowanie na krzyżu na wąskim ekranie (`useLayoutEffect`, bez mignięcia w lewym górnym rogu).
- **Lookbook (`docs/lookbook.html`)**: sekcja 08.5 zaktualizowana do płaskiego, numerowanego mockupu na krzyżu (prostokątne kafelki 2×2, kolumna pomocnicza); opisy wersji v1/v2/v3 w README i lookbooku.

## [0.55.2] — 2026-12-20 (gałąź `refactor/minimalist-flat-ui`)

### Poprawiono
- **Lookbook (`docs/lookbook.html`) — detale rysowania demo menu kontekstowego (sekcja 08.1)**:
  - **X w środkowym kółku** (oba dema): przeniesiony z przesuniętego `translate(272 210)` (offset +4/+4 px, rozpiętość 12 px, stroke 2 px) do ikony 16 × 16 px (`h-4 w-4`) idealnie wycentrowanej w `(280, 218)` — proporcje zgodne z `RadialContextMenu.tsx`,
  - **centralny przycisk X**: obwódka 2 px rysowana do wewnątrz (`r=21`, zamiast wystającej `r=22`), pierścień spoczynkowy 3 px przylega do krawędzi (`r=23.5`, `--border-ring`, zamiast przerwy 24..27), glow w demo B dopasowany do poprawnego promienia,
  - **optyczne centrowanie kodów W2** — tekst kodu przesunięty o 1,1 px w górę, żeby ikona + kod były wyśrodkowane w wycinku,
  - zweryfikowano geometrię wszystkich 12+22 ścieżek wycinków względem `buildSectorPath` (promienie, kąty, półłuki, flagi łuków) — zgodna z kodem.

## [0.55.1] — 2026-12-20 (gałąź `refactor/minimalist-flat-ui`)

### Dodano
- **Lookbook (`docs/lookbook.html`) — nowa sekcja 08 „Menu kontekstowe”** (istniejące sekcje 01–07 bez zmian; wpis w nawigacji desktop i mobile):
  - **08.1 Obecny styl — menu pierścieniowe (6 × 4 wycinki)**: dwa statyczne demo w inline SVG — spoczynek (6 kategorii W1, środkowy X, pasek podpowiedzi) oraz wybrana kategoria z 4 opcjami W2 wachlarzem, aktywną opcją, paskiem ścieżki, toastem i indeksami deweloperskimi `W1·x` / `W2·x.y`,
  - **08.2 Geometria, kolory i stany**: promienie pierścieni (64/78, 118/142), grubość wycinków ±21 px, fill 20/22%, stroke 2 px, poświata 8 px, przygaszenie, dociąganie do krawędzi, tabela stanów i sterowania,
  - **08.3 Kategorie (6) × opcje (4)**: tabela kodów, kolorów, ikon i przykładowych opcji,
  - **08.4 Kod i kontrakt**: stałe stylu + `openContextMenu` z `MapStage.tsx` (prawy klik działa; długie przytrzymanie palca — planowane, niezaimplementowane; podgląd deweloperski),
  - **08.5 Miejsce na nowy styl**: placeholder na przyszły, alternatywny wariant menu jako osobny komponent na tym samym kontrakcie `lib/contracts/contextMenu.ts` z przełącznikiem wariantu.

## [0.55.0] — 2026-12-20 (gałąź `refactor/minimalist-flat-ui`)

### Zmieniono
- **Minimalistyczne, płaskie szuflady (bez zbędnych kart)**:
  - **Menu Ostrzału** (`BallisticMenuPanel.tsx`): kategorie środków ogniowych i historia salw bez `SectionCard` — parametry profilu to płaska lista `ReadoutRow` na tle panelu, historia salw ma płaski nagłówek, a każda salwa pozostaje osobną, zaokrągloną kartą (`rounded-[6px] border border-subtle bg-surface-elevated px-2.5 py-2 font-mono text-[11px]`), bez zewnętrznej karty. „Ostatni ostrzał” w menu również bez karty.
  - **Rejestr trafień** (`HitsPanel.tsx`): usunięta zewnętrzna karta `SectionCard` — komunikat pustej listy (`Notice`) i tabela leżą bezpośrednio na tle szuflady; nagłówek z liczbą wpisów jako płaski tekst, tabela 11 px / nagłówki 10 px.
  - **Typografia**: `ReadoutRow` — wartość mono 12 px (było 11 px), `Notice` — 12 px (było 11 px) — czytelność zamiast obramowań.
- **`SectionCard` pozostaje w `src/components/ui.tsx`** jako wydzielony, opcjonalny komponent karty z zaokrąglonymi rogami — do użycia punktowego (np. pojedyncze obiekty na liście), nie jako domyślny wrapper treści kategorii.
- **Lookbook (`docs/lookbook.html`)**: sekcja 03 przebudowana na **„Dane i karta”**:
  - 03.1 Płaskie listy odczytu (domyślne, bez kart),
  - 03.2 **SectionCard — wydzielona karta (komponent opcjonalny)** z definicją, przykładem i kodem,
  - 03.3 Rejestr trafień — tabela bez karty,
  - 03.4 Historia salw — każda salwa jako osobna, zaokrąglona karta (bez zewnętrznej karty).
- README: opis płaskich szuflad i wydzielonego `SectionCard`.

## [0.54.0] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Dodano / zmieniono
- **`MapTextPanel` — wspólny panel tekstowy mapy** (`src/components/mapTextPanel.ts`, stała `MAP_TEXT_PANEL_CLASS`): jeden styl dla wszystkich tekstów na mapie — `border-0 bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] text-[var(--text-primary)] backdrop-blur-sm` (bez ramki, rounded i cienia). Używany w trzech miejscach:
  - `GridHud` — karta współrzędnych,
  - `LastSalvoOverlay` — nakładka „Ostatni ostrzał”,
  - `MapHint` — podpowiedzi pod lewą linią celownika (pick-hint, brak GPS).
- **Lookbook (`docs/lookbook.html`)**: dodana sekcja **05.2 MapTextPanel — wspólny panel tekstowy mapy** (3 zastosowania, kod); opis MapHint / „Ostatniego ostrzału” / GridHud przeredagowany jako warianty `MapTextPanel` (koniec z opisem „stylizowane jak karta współrzędnych”); sekcja Cienie doprecyzowana — `--shadow-popover` tylko dla uniesionych kontrolek, panele tekstowe mapy nie mają cienia/ramki/zaokrąglenia (usunięte sugestie o pływających kartach z cieniem); podniesione numery podsekcji 05.x; numer wersji w przykładach zaktualizowany.
- README: opis `MapTextPanel` i zasady cieni.

## [0.53.1] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Zmieniono
- **Ustawienia → Deweloperskie — porządki w opcjach lokalizacji**: usunięte przyciski „Wskaż na mapie” (`dev.mockPick`) i „Ustaw w środku mapy” (`dev.mockSetCenter`) — ręczne ustawianie pozycji jest na mapie. Przełącznik „Ręczna lokalizacja (mock GPS)” steruje teraz **widocznością przycisku ręcznego ustawienia pozycji na mapie** (obok GPS): `showManualLocationButton` w kontrakcie `dev` (domyślnie włączony); zmieniony hint; usunięte nieużywane klucze `dev.mockPick*`, `dev.mockSetCenter`.
- README: zaktualizowany opis opcji deweloperskich.

## [0.53.0] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Dodano
- **Tymczasowa opcja „Ukryj strefę ostrzału (nie licz celu)”** w Ustawienia → Deweloperskie (`hideTargetArea` w `salva.appearance.v1`, domyślnie wyłączona):
  - ukrywa rysunki wybranej strefy ostrzału na mapie (obszar celu, stożek rozrzutu, środek celu) — rysunki ostatniej salwy zostają,
  - dezaktywuje wybrany cel: przycisk „Ostrzał” zablokowany, `fire()` zwraca `null`, nie można zatwierdzić nowego celu (przycisk „Wskaż cel” nieaktywny, pick odrzucany),
  - zapamiętany cel nie jest kasowany — po wyłączeniu opcji wraca; historia salw bez zmian.

## [0.52.5] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Dodano
- **Numer wersji na splash screenie** — pod napisem „Salva” (`v0.52.5`, `JetBrains Mono 11 px`, `#8a8a8a`); Vite wstrzykuje wersję z `CHANGELOG.md` do `index.html` przez plugin `htmlVersionPlugin` (`%APP_VERSION%`), więc nie trzeba jej duplikować ręcznie.

## [0.52.4] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Zmieniono
- **Numer wersji aplikacji widoczny stale** — przeniesiony z przycisku „Wyjdź z trybu ostrzału” (znikał po wyjściu z trybu) do stałego paska atrybucji w prawym dolnym rogu mapy (`v0.52.4 · © OpenStreetMap · AWS Terrarium`, `data-app-version`).

## [0.52.3] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Dodano
- **Numer wersji aplikacji obok przycisku „Wyjdź z trybu ostrzału”** (po lewej stronie, zwykły napis `v0.52.3`, `font-mono text-[10px]`, `data-app-version`; na jasnej mapie ciemny tekst, na ciemnej jasny z delikatnym cieniem).

## [0.52.2] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Zmieniono
- **Węższa druga kolumna menu Ostrzału**: nowe opcjonalne pole manifestu `drawerWidth: 'compact'` (obok `drawerLayout: 'two-column'`) — szuflada Ostrzału po wybraniu kategorii ma szerokość `min(436 px, calc(100vw - 118 px))` zamiast 560 px (druga kolumna ~292–314 px, minimalna czytelna szerokość); Ustawienia nadal 560 px. Zwinięty stan kategorii bez zmian (172 px).

## [0.52.1] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Zmieniono
- **Menu Ostrzału bez duplikowania kontrolek z mapy (mobile)**: usunięte kategorie „Obszar celu”, „Stanowisko (GPS)” i „Ostrzał” oraz dublowane przyciski („Wskaż cel na mapie”, przycisk „Ostrzał”, ostrzeżenia o braku celu/pozycji). W menu zostały wyłącznie: 4 środki ogniowe (parametry profilu) oraz **Historia salw** (ostatni wynik, gdy nie jest nakładką na mapie + lista salw). Celowanie, stanowisko (GPS/ręczne), podpowiedź braku pozycji i strzał są wyłącznie na mapie.
- Usunięte nieużywane klucze i18n: `ballistic.menu.target`, `ballistic.menu.shooter`, `ballistic.menu.fire`, `ballistic.shooterNoPositionPanel`; zaktualizowany README.

## [0.52.0] — 2026-12-20 (gałąź `feature/ballistic-side-menu`)

### Zmieniono
- **Nowe dwukolumnowe menu Ostrzału** (`BallisticMenuPanel`, wzorowane na Ustawieniach; stary `BallisticPanel.tsx` zostaje w repo jako referencja i nie jest już renderowany):
  - pierwsza kolumna (szuflada kategorii) — środki ogniowe (Moździerz, Artyleria klasyczna, Artyleria rakietowa, Rakietowa manewrująca; wybór ustawia profil i otwiera jego parametry) oraz sekcje: Obszar celu, Stanowisko (GPS), Ostrzał (przycisk strzału, ostrzeżenia, wynik, historia salw),
  - druga kolumna pojawia się **dopiero po wybraniu kategorii**; dopóki jej nie ma, szuflada zwęża się do listy kategorii (reguła `:has()` + `data-drawer-second-column` w `ModuleDrawer`/`globals.css`),
  - kategoria środka ogniowego pokazuje parametry z profilu (zasięgi, rozrzut, czas lotu, ROF, jednostka ognia na salwę, maks. amunicja),
  - moduł Ostrzał ma `drawerLayout: 'two-column'`.
- **Podpowiedź „brak pozycji GPS” przeniesiona z panelu na mapę**: nowy bazowy komponent `MapHint` (karta pod lewą linią wiodącą celownika — jak podpowiedź trybu wskazywania, tekst zaznaczalny); używa jej `PickBanner` oraz `BallisticMapControls` (`data-shell="ballistic-no-position"`, komunikat „Brak pozycji GPS — włącz lokalizację.”, ukryta podczas wskazywania ręcznej pozycji). W kategorii Stanowisko (GPS) przy braku pozycji tylko krótka notka „Brak pozycji — podpowiedź na mapie.”.
- Nowe klucze i18n: `ballistic.menu.*`, `ballistic.profile.*`, `ballistic.shooterNoPositionPanel`.

## [0.51.1] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Usunięto (porządki — martwy kod)
- Nieużywane klucze i18n będące pozostałościami po usuniętym panelu Lokalizacja i starym przycisku ręcznego stanowiska: `map.description`, `grids.description`, `grids.compass`, `location.description`, `location.error.*`, `location.recenter`, `location.accuracy`, `location.altitude`, `location.latLon`, `location.mgrs`, `location.utm`, `location.noFix`, `location.mockNotice`, `ballistic.shooterManual`, `ballistic.manualPickHint`.
- Nieużywane eksporty `setLocale` / `getLocale` z `lib/i18n/index.ts` (na razie jeden język PL).

## [0.51.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Zmieniono
- **Ujednolicony format definiowania typu artylerii** (`fireSupport.ts`): każdy środek ogniowy opisuje jedna deklaratywna definicja z sekcjami:
  - `range: { minM, optimalM, maxM }`,
  - `dispersion: { fraction }`,
  - `flight: { minMs, maxMs, arcExponent, route? }`,
  - `limits: { maxRatePerMinute, salvoUnit, maxAmmo }` (maksymalny ROF, jednostka ognia na salwę, maksymalny limit amunicji — wartości robocze, jeszcze nie egzekwowane per profil),
  - `defineFireSupport()` waliduje definicję przy starcie (zakresy, rozrzut, czasy, fala, limity); `FIRE_SUPPORT_ORDER` jest źródłem unii `FireSupportId`, `isFireSupportId` korzysta z listy — dodanie nowego typu to wpis w kolejności + definicja + tekst i18n.
- Zaktualizowane wszystkie odwołania (store, panel Ostrzał, nakładki mapy/3D); zachowanie bez zmian (limity globalne 1,5 s / maks. 4 pociski w locie pozostają).

## [0.50.1] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dokumentacja
- `PLAN.md`: zapisane ustalenie **„7a. Limity ognia per środek ogniowy”** — każdemu środkowi ogniowemu przypiszemy maksymalny ROF oraz jednostkę ognia na salwę; limity mają wynikać z profilu środka ogniowego zamiast globalnych stałych (wartości do ustalenia przy wdrażaniu).

## [0.50.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dodano
- **Opcjonalny tryb „Szybkie strzały (wiele pocisków w locie)”** — przełącznik w Ustawienia → Ogólne (`rapidFireEnabled` w `salva.appearance.v1`, **domyślnie wyłączony** = jeden pocisk naraz, jak wcześniej).
- **Limity chroniące serwer relay przed spamem:**
  - **cooldown 1,5 s** między kolejnymi strzałami (`FIRE_COOLDOWN_MS = 1500`) — zawsze, niezależnie od trybu i animacji; przycisk „Ostrzał” jest wtedy zablokowany (`useFireCooldownActive`, `fireCooldownUntil` w store); maks. ~40 strzałów/min < limit serwera 60/min na `opID:id`,
  - **maks. 4 pociski jednocześnie w locie** (`RAPID_FIRE_MAX_CONCURRENT = 4`) — tylko przy włączonych szybkich strzałach; po przekroczeniu przycisk zablokowany do uderzenia któregokolwiek pocisku,
  - walidacja także w `fire()` (zwraca `null` przy naruszeniu limitu — nie tylko blokada UI).
- README: opis przełącznika i limitów.

## [0.49.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Zmieniono
- **Można strzelać kolejne pociski, gdy poprzednie są jeszcze w locie** — pojedynczy `flight` zastąpiony listą `flights` w `ballistic/store.ts`:
  - `fire()` nie blokuje się już przy aktywnym locie — każdy strzał dodaje nowy lot (własny tor, czas, uderzenie); `completeFlight(salvoId?)` kończy pojedynczy lot lub wszystkie (każdy zakończony pocisk trafia do historii i wysyłki osobno),
  - przycisk „Ostrzał” jest gotowy do strzału także podczas lotu poprzednich pocisków (czerwona ramka), rakieta pulsuje, dopóki leci co najmniej jeden pocisk,
  - licznik na mapie pokazuje czas do **najbliższego** uderzenia (`useFlightRemainingMs` — minimum z aktywnych lotów),
  - mapa rysuje ślady i linie wiodące **wszystkich** aktywnych pocisków jednocześnie, a nakładka 3D (`FlightArcOverlay`) renderuje osobny łuk dla każdego lotu (unikalne gradienty),
  - wyłączenie animacji / wyjście z trybu kończy wszystkie aktywne loty.

## [0.48.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dodano
- **Lekko losowa wariacja falistej trasy dla każdego strzału** (`randomizeRouteWave` w `fireSupport.ts`): amplituda 85–120% bazowej, liczba fal ±0,25 (`waves`), faza ±0,45 rad (`RouteWave.phase`); początek i koniec trasy nadal dokładnie w stanowisku i punkcie trafienia.
- Wariant zapisywany per salwa (`SalvoResult.route`) i używany przez animację na mapie (`BallisticOverlay`) oraz zasłonę 3D (`FlightArcOverlay`) — stare salwy bez `route` korzystają z bazowego profilu.
- Profile bez `route` (moździerz, artyleria, rakietowa) bez zmian.

## [0.47.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dodano
- **Nowy środek ogniowy „Rakietowa manewrująca”** (`cruise`) z **falistą trasą lotu** — pozostałe profile (moździerz, artyleria klasyczna, artyleria rakietowa) bez zmian:
  - profil: zasięg 3000–60 000 m (optymalny 25 000 m), czas lotu 2,0–9,0 s, spłaszczony łuk (`arcExponent 0.4`), rozrzut 1,5%,
  - `route: { lateralAmplitudeFraction: 0.12, waves: 1.25 }` — poprzeczna fala `sin(π·p)·sin(2π·waves·p)` (2–3 zakręty), zaczyna i kończy się dokładnie w stanowisku i celu,
  - `computeRoutePoint(shooter, impact, p, route)` w `fireSupport.ts` — wspólny licznik pozycji na trasie (prosta dla pozostałych profili, fala dla `cruise`),
  - animacja na mapie (`BallisticOverlay`): ślad i linia wiodąca próbkowane wzdłuż trasy (krzywa na mapie zamiast prostej), punkt pocisku i odliczanie bez zmian,
  - zasłona 3D (`FlightArcOverlay`): podstawa/parabola podąża za falistą trasą,
  - UI panelu Ostrzał: siatka środków ogniowych 2×2 (4 przyciski), nowy klucz i18n `ballistic.fireSupport.cruise`.

## [0.46.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dodano
- **Kształt łuku lotu zależny od środka ogniowego** (`arcExponent` w profilu `fireSupport.ts`): `h(t) = H · (4·t·(1−t))^p` w `FlightArcOverlay`.
  - moździerz i artyleria klasyczna: `p = 1` — dotychczasowa parabola,
  - **artyleria rakietowa (dalekiego zasięgu): `p = 0.4` — spłaszczona parabola**: stromy wzlot, wypłaszczenie w środku lotu, stromy atak na cel (dotyczy zasłony, śladu i odcinka wiodącego paraboli oraz punktu pocisku).

## [0.45.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Zmieniono
- **Usunięto wybór koloru linii lotu** z Ustawień → Wygląd (sekcja „Linia lotu pocisku”) oraz zależności w kodzie: `flightLeadColor` / `setFlightLeadColor`, `FlightLeadColorId`, `FLIGHT_LEAD_COLOR_ORDER`, `FLIGHT_LEAD_COLOR_HEX`, `isFlightLeadColor`, klucze i18n `appearance.flightLead.*` i `appearance.flightLeadColors.*` (stare zapisy w `salva.appearance.v1` są ignorowane).
- **Płaska linia lotu rysowana po mapie jest zawsze szara** (`#8c8c8c`) w czasie animacji — w obu stylach mapy (ciemnym i jasnym); dotyczy linii wiodącej i przerywanego śladu (`salva-ballistic-flight-lead` / `-trail`).
- **Animowana parabola na warstwie 3D zostaje odpowiednio biała (ciemna mapa) / czarna (jasna mapa)** — bez zmian w `FlightArcOverlay`; pełna linia strzału po uderzeniu: biała (ciemna mapa) / czarna (jasna mapa).

## [0.44.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dodano
- **Czarny styl lotu pocisku na jasnej mapie** (automatycznie, gdy `mapStyle === 'light'`): płaska linia wiodąca i przerywany ślad w locie (`salva-ballistic-flight-lead` / `-trail`) są czarne (`#000000`) zamiast koloru z Wyglądu, parabola lotu (`FlightArcOverlay`: ślad, odcinek wiodący, zasłona, pocisk z białą obwódką) również czarna — „czarna linia w powietrzu”; pełna linia strzału po uderzeniu (`salva-ballistic-shot-line`) na jasnej mapie też jest czarna. Na ciemnej mapie bez zmian (kolor z Ustawień → Wygląd, biała linia po uderzeniu).

## [0.43.1] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Zmieniono
- **Kafelki stylu mapy — tylko dwa style**: **Ciemny** (`dark`, domyślny — pierwotne parametry: opacity 0.85, saturation −0.9, brightness 0.04–0.34, contrast 0.3, tło `#0a0a0a`) i **Jasny** (`light`). Usunięte presety „Nocny” i „Kontrastowy” (stare zapisy z ich wartością → walidacja wraca do `dark`).

## [0.43.0] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dodano
- **Style renderowania mapy — kafelki w Ustawienia → Wygląd nad wyborem koloru celownika**: presety `mapStyle` (`src/lib/map/mapStyles.ts`) zmieniające parametry rastera OSM i tło (bez wymiany kafli):
  - **Ciemny** (`dark`, domyślny — dotychczasowy wygląd),
  - **Jasny** (`light` — jasny podkład do czytania w słońcu).
  - Zmiana działa **na żywo** (`applyMapStyle` w `layers.ts`, efekt w `MapStage`), zapis w `salva.appearance.v1` z walidacją (stare zapisy → `dark`), kafelki pokazują podgląd stylu (kolor/tło/filtr) i zaznaczenie.
  - Nowe klucze i18n: `appearance.mapStyle.title`, `appearance.mapStyle.hint`, `appearance.mapStyles.*`.

## [0.42.3] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dokumentacja
- `PLAN.md`: dodana sekcja **„7. Poradnik użytkownika ze zrzutami ekranu (na koniec)”** — zapisany plan wykonania poradnika ze zrzutami z podglądu przeglądarki (lista ujęć, mock GPS, przywrócenie `localStorage`, katalog docelowy, ograniczenia); zaktualizowany kamień milowy adaptera GET (Salva Hit Relay — zrobione).

## [0.42.2] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Dokumentacja
- README: dodana sekcja **„Jak oddać strzał (krok po kroku)”** — tryb Ostrzał, wybór środka ogniowego, stanowisko GPS/ręczne, wskazanie i zatwierdzenie obszaru celu (kolory celownika i przycisku „Wskaż cel”), gotowość przycisku „Ostrzał”, licznik lotu, wynik/nakładka „Ostatni ostrzał”, wysyłka/rejestr trafień, wyjście z trybu.

## [0.42.1] — 2026-12-19 (gałąź `fix/flight-time-distance`)

### Poprawiono
- **Czas lotu pocisku zależy teraz od odległości do celu** (wcześniej dla każdego środka ogniowego był taki sam — `distance / speed` wpadało w sztywny sufit 6 s dla większości zasięgu):
  - profile w `fireSupport.ts`: `minFlightMs` / `maxFlightMs` zamiast `projectileSpeedMps` — moździerz 1,2–7,0 s (dla 100–7000 m), artyleria klasyczna 1,5–8,0 s (1000–24 000 m), artyleria rakietowa 1,0–5,0 s (3000–40 000 m),
  - `computeFlightDurationMs(profile, distance)` rośnie degresywnie (≈ √zasięgu) między min a maks zasięgiem — bez płaskiego sufitu, każda odległość daje inny czas,
  - czas liczony z rzeczywistej odległości uderzenia (`result.distanceM`) zamiast odległości do środka celu (z uwzględnieniem rozrzutu).
- README: dopisana informacja o zależności czasu lotu od odległości.

## [0.42.0] — 2026-12-19 (gałąź `feature/map-performance-mode`)

### Dodano
- **Trwały „Tryb oszczędny mapy (2D)”** (`mapPerformanceMode` w `salva.appearance.v1`, domyślnie `false`, stare zapisy działają) — dla słabszych urządzeń / WebView (Capacitor):
  - Ustawienia → Ogólne: przełącznik **„Tryb oszczędny mapy (2D)”** z podpowiedzią (wyłącza teren 3D, hillshade, DEM i ogranicza rozdzielczość renderowania),
  - `src/lib/map/layers.ts`: `buildBaseStyle({ performanceMode })` — w trybie oszczędnym pomija źródła `terrarium` i `terrarium-terrain` oraz warstwę `terrain-hillshade` (zero pobierania DEM); `applyDemStyle(map, enabled)` do przełączania na żywo,
  - `MapStage.tsx`: start w 2D bez terenu (`maxPitch: 0`, `dragRotate`/`pitchWithRotate`/`touchPitch` wyłączone), przyciski przechyłu 3D i 2D/3D zablokowane (`data-map-pitch3d`, `data-map-mode`, `data-map-performance`), `pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5)`,
  - przełączanie w Ustawieniach działa **na żywo bez restartu mapy**: włączenie zdejmuje teren, usuwa warstwę hillshade i źródła DEM oraz ustawia `maxPitch 0`; wyłączenie przywraca źródła DEM, hillshade, teren 3D i `maxPitch 75`.
- Zweryfikowano lokalnie: przed włączeniem teren + DEM + hillshade + `maxPitch 75`; po włączeniu brak terenu/DEM/hillshade, `maxPitch 0`, przyciski zablokowane, tryb 2D; po wyłączeniu pełne przywrócenie; start z zapisanym `true` od razu bez DEM.

## [0.41.10] — 2026-12-19 (gałąź `main`)

### Poprawiono
- **Kompas nie „zawraca” przy przejściu przez południe** (bearing ±180°): kąt obrotu SVG jest teraz ciągły (nierozwinięty) — `rotation` aktualizowany najkrótszą różnicą kątów (`shortestAngleDelta`), więc animacja CSS `rotate` przechodzi płynnie przez -180/180 zamiast przeskakiwać o 360° i animować długą drogę powrotną. Litera „N” liczona z tego samego ciągłego kąta (obraca się płynnie i pozostaje pozioma).

## [0.41.9] — 2026-12-19 (gałąź `main`)

### Zmieniono
- Litera „N” przy kompasie bez cienia (`drop-shadow` usunięty).

## [0.41.8] — 2026-12-19 (gałąź `main`)

### Dodano
- **Litera „N” przy kompasie** (HUD siatek): przyczepiona do czubka grotu północy (położenie liczone z promienia grotu i obrotu `-bearing`, tuż za czubkiem), zawsze ustawiona czytelnie poziomo — nie obraca się razem z kompasem (`data-compass-north`, `font-mono`, 9 px, z cieniem dla czytelności na mapie).

## [0.41.7] — 2026-12-19 (gałąź `main`)

### Dokumentacja
- README: dodana sekcja **„Ekran celowania — opis UI”** (celownik i kolory, przyciski prawy górny róg: wyjście i „Wskaż cel” z zielonym podświetleniem, przycisk „Ostrzał” na środku prawej krawędzi z ikoną rakiety/czerwonym stanem gotowości/licznikiem lotu, pasek dolny: GPS + ręczne ustawienie pozycji, przyciski wyglądu mapy, tryb wskazywania z „Zatwierdź”/„Anuluj”/podpowiedzią, nakładka „Ostatni ostrzał” z X i ikoną na pasku, karta współrzędnych/kompas, pasek boczny).

## [0.41.6] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Przycisk „Wskaż cel na mapie” gaśnie, gdy celu nie można wyznaczyć** — dodano warunek `activePickValid` (ten sam, który zmienia kolor celownika na czerwony przy braku zasięgu / błędnym obszarze): `canMark = (pickId === 'ballistic' && mode === 'center') && valid`. Przy nieważnym celu przycisk jest wyłączony, przygaszony (`opacity-40`) i bez zielonego podświetlenia (`data-mark-ready="false"`).

## [0.41.5] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Przycisk „Wskaż cel na mapie” (`data-ballistic-mark`) podświetla się na ciemno zielono, gdy można wyznaczyć cel** (`mapReady && canMark` — aktywny tryb wskazywania celu): ciemne tło `bg-[var(--surface-elevated)]/95`, zielona ramka i ikona `#22c55e`, hover `#4ade80` — stylistyka jak w gotowym przycisku „Ostrzał” (bez poświaty). Atrybut `data-mark-ready`. Gdy nie można oznaczyć celu — przycisk przygaszony, wyłączony.

## [0.41.4] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Przyciski sterowania wyglądem mapy** (przechył 3D, 2D/3D) obniżone o 12 px (`bottom-16` → `bottom-[52px]`).
- **Zamiana wyglądu przycisków**: „Oznacz / Wskaż cel na mapie” (`data-ballistic-mark`) ma teraz styl główny (wypełnienie `accent-primary`, tekst `accent-primary-fg`), a „Zatwierdź” w trybie wskazywania ma styl przycisku oznaczania celu (obramowanie `border-subtle`, tło `surface-elevated/95`, `backdrop-blur`, cień, tekst `text-primary`).

## [0.41.3] — 2026-12-19 (gałąź `main`)

### Poprawiono
- Karta podpowiedzi w trybie wskazywania środkiem jest **klikalna i można zaznaczyć jej tekst** (`pointer-events-auto`, `select-text` na karcie i tekście; ikona `pointer-events-none select-none`) — leży nad warstwą mapy (`z-40`), więc nie jest już przykryta warstwą klikalną mapy.

## [0.41.2] — 2026-12-19 (gałąź `main`)

### Zmieniono
- Karta podpowiedzi trybu wskazywania środkiem (`pick-hint`) stylizowana jak karta współrzędnych (`GridHud`): bez ramki i zaokrągleń, `bg-[var(--surface-primary)]/85`, `px-2.5 py-2`, `font-mono text-[10px] leading-[1.55]`, `backdrop-blur-sm`, tekst `text-[var(--text-primary)]`.

## [0.41.1] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Tryb wskazywania środkiem (`center`, np. ręczne ustawianie pozycji) — układ podpowiedzi i przycisków**:
  - podpowiedź (`data-shell="pick-hint"`) jest pod **lewą linią wiodącą celownika** (`left: 8px`, `top: calc(50% + 10px)`, max szerokość połowy obszaru mapy),
  - przycisk **„Zatwierdź”** (`data-pick-confirm`) jest **wyśrodkowany na pionowej linii wiodącej celownika** (środek mapy w poziomie; siatka `1fr auto 1fr` u dołu), „Anuluj” (`data-pick-cancel`) obok po prawej.
  - Tryb `tap` (dotknięcie mapy) bez zmian.

## [0.41.0] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Ręczne ustawianie pozycji przeniesione z panelu Ostrzał na mapę** — przycisk obok kontrolki GPS (na prawo od niej, na dole mapy): ikona `ArrowDownToLine` (strzałka w dół w poziomą linię), 44×44 px, `data-location-manual`, aktywny po załadowaniu mapy; uruchamia wskazanie mock GPS w celowniku („Zatwierdź”/„Anuluj”).
- Przycisk działa **także gdy GPS ma pozycję** — pozwala ręcznie nadpisać położenie (mock GPS ignoruje odczyty GPS do wyczyszczenia).
- W panelu Ostrzał usunięto przycisk „Ustaw ręcznie na mapie (mock GPS)”; przy braku pozycji zostaje samo ostrzeżenie. Nowe klucze i18n: `location.manualSet`, `location.manualPickHint`.

## [0.40.9] — 2026-12-19 (gałąź `main`)

### Zmieniono
- Licznik odliczania lotu powiększony o 50% razem z etykietą: `text-[15px] leading-[21px]`, `px-[5px]`, `rounded-[3px]` (było 10/14 px, px-[3px], rounded-[2px]).

## [0.40.8] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Licznik odliczania lotu pocisku przeniesiony z dołu mapy na lewo od przycisku „Ostrzał”**, na poziomej linii wiodącej celownika (`right: 64 px`, wyśrodkowany pionowo). Wygląd jak etykiety skali azymutu/kompasu: białe cyfry (`#fff`), `font-mono text-[10px] leading-[14px] tabular-nums`, tło `rgba(10,10,10,0.9)`, `rounded-[2px]`; format z przecinkiem i dwoma miejscami: `0,00 s` (`ballistic.flightCountdown` = `{seconds} s`).

## [0.40.7] — 2026-12-19 (gałąź `main`)

### Zmieniono
- Animowana ikona rakiety na przycisku „Ostrzał” **pulsuje tylko po strzale, gdy trwa lot i przycisk jest zablokowany** (`flight`); gdy przycisk jest gotowy do strzału (lub bez celu) ikona jest statyczna — `<animateTransform>` montowany warunkowo.

## [0.40.6] — 2026-12-19 (gałąź `main`)

### Zmieniono
- Przycisk „Ostrzał” gotowy do strzału: **ciemne tło** (`bg-[var(--surface-elevated)]/95`) zamiast różowego wypełnienia, czerwona ramka i ikona (`#f87171`, hover `#fca5a5`), **usunięta poświata** (`box-shadow` glow).

## [0.40.5] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Przycisk „Ostrzał” świeci blado czerwono, gdy system jest gotowy do strzału** (`canFire`: wybrany obszar celu, stanowisko GPS/mock i cel w zasięgu): ramka `#f87171`, tło `rgba(248,113,113,0.22)`, jaśniejsza ikona `#fecaca`, poświata `0 0 16px rgba(248,113,113,0.65)`, hover mocniejszy. Gdy warunki nie są spełnione — przycisk pozostaje wyłączony i przygaszony (bez poświaty). Dodany atrybut `data-fire-ready`.

## [0.40.4] — 2026-12-19 (gałąź `main`)

### Zmieniono
- Animowana ikona rakiety na przycisku „Ostrzał” powiększona o ~30% (`32 px → 42 px`, `h-[42px] w-[42px]`).

## [0.40.3] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Przycisk „Ostrzał” (na środku prawej krawędzi) ma animowaną ikonę rakiety** — inline SVG 100×100 (obrót 135°, pulsowanie `translate` 0,8 s w pętli, wypełnienie `currentColor`), rozmiar 32×32 px zamiast statycznej ikony `Bomb`.

## [0.40.2] — 2026-12-19 (gałąź `main`)

### Zmieniono
- **Przycisk „Ostrzał” (bomba) przeniesiony na wysokość połowy ekranu** — na prawej krawędzi mapy, w połowie poziomej linii wiodącej celownika (`absolute right-3 top-1/2 -translate-y-1/2`, z-30), z zachowanym dotychczasowym odstępem od krawędzi (`right-3` = 12 px). Przyciski „Wyjdź z trybu ostrzału” i „Oznacz” zostały w prawym górnym rogu.

## [0.40.1] — 2026-12-19 (gałąź `review/2026-12-19-kontrola`)

### Poprawiono
- **Cykl importów** przy kontroli kodu: `ModulesSettingsCategory` importował `@/modules/registry` (rejestr importuje moduł ustawień → cykl; przy HMR `ReferenceError: Cannot access 'settingsModule' before initialization`). Dodano kontrakt `lib/contracts/hiddenModules.ts` (`useHiddenModulesStore`); rejestr publikuje tam listę modułów `rail: false`, a kategoria „Moduły” czyta wyłącznie kontrakt z `lib/`.

## [0.40.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Przełącznik splash screena w Ustawienia → Ogólne**: „Ekran startowy (splash)” (`showSplash` w `salva.appearance.v1`, domyślnie włączony). Wyłączenie powoduje pominięcie ekranu startowego — inline script w `index.html` czyta `showSplash` z localStorage przed pierwszym renderem i dodaje `html.salva-splash-off` (CSS `display: none`), a `main.tsx` od razu usuwa element splash.
- Klucze i18n: `settings.showSplash`, `settings.showSplashHint`.

## [0.39.8] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Splash screen: napis „Salva” przesunięty bliżej linii podłoża pod rakietami (`gap: 0`, ujemny `margin-top` kompensujący 7% pustego marginesu SVG pod linią — napis ~8 px pod linią).

## [0.39.7] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Splash screen: font napisu „Salva” zmieniony z Chakra Petch na **JetBrains Mono** (500) — lokalny `@font-face` z `public/fonts/jetbrains-mono-latin-500.woff2`; rozmiar 30 px, rozstrzelenie 0.32em. Usunięto zależność `@fontsource/chakra-petch` i pliki Chakra Petch z `public/fonts`.

## [0.39.6] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Splash screen: linia podłoża, na którą spadają rakiety — cieńsza (`stroke-width` z `3` na `1.5`).

## [0.39.5] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Splash screen: font napisu „Salva” zmieniony na **Chakra Petch** (600) — lokalny `@font-face` z `public/fonts/chakra-petch-latin-600.woff2`, `font-display: swap`; rozmiar 30 px, rozstrzelenie 0.36em. Dodana zależność `@fontsource/chakra-petch` (źródło plików fontu).

## [0.39.4] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Splash screen: powiększony napis „Salva” (`28px`, rozstrzelenie `0.42em`, kolor `#f2f2f2`) i usunięty pasek ładowania (`splash-bar` + animacja).

## [0.39.3] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Splash screen wydłużony z 1,5 s do **3 s** (`SPLASH_MIN_MS = 3000` w `src/main.tsx`); wygaszanie 260 ms i animacja rakiet bez zmian.

## [0.39.2] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Splash screen: animacja rakiet zmieniona z `#161616` na **biały** (`#ffffff`) — wypełnienia, obrys i linia podłoża.

## [0.39.1] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Splash screen**: zamiast kwadratu z literą „S” — animowana grafika SVG z rakietami (6 rakiet startujących i wybuchających, SMIL `<animateTransform>`/`<animate>`, wypełnienie `#161616`) nad napisem „Salva”; wysokość grafiki `clamp(150px, 30vh, 240px)`, proporcje 240×500 zachowane.

## [0.39.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Splash screen przy ładowaniu aplikacji** (`index.html`, inline CSS/JS — widoczny natychmiast, przed załadowaniem bundla): ciemne tło `#0a0a0a`, logo „S” w kwadracie (delikatna pulsacja ramki), napis „SALVA” z rozstrzeleniem i animowany pasek postępu (cyan `#67b8cc`); respektuje `prefers-reduced-motion`.
- Czas trwania: **minimum 1,5 s** od startu strony (`window.__salvaSplashStart`), potem płynne wygaszenie 260 ms i usunięcie z DOM (`src/main.tsx`).

## [0.38.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Ikona „Pokaż ostatni ostrzał” na pasku bocznym** po zamknięciu nakładki X-em: zamknięcie nie usuwa już wyniku całkowicie — w dolnym odcinku lewego paska pojawia się ikona (`ScrollText`, 44×44 px, `data-last-salvo-rail`, aria „Pokaż ostatni ostrzał”); kliknięcie przywraca nakładkę. Nowa salwa znów pokazuje nakładkę (stan `dismissedId` w `useLastSalvoOverlayStore`, sesyjny).
- Kontrakt `SalvaModule.RailExtra` — moduł może dodać własną ikonę/akcję na dole paska bocznego (`LeftRail` renderuje `extras` w kontenerze `empty:hidden`); shell pozostaje generyczny.
- Klucz i18n: `ballistic.showLastSalvo`.

## [0.37.1] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Nakładka „Ostatni ostrzał” stylizowana jak karta współrzędnych** (`GridHud`): ciemny półprzezroczysty panel `bg-[var(--surface-primary)]/85`, `font-mono text-[10px]`, `backdrop-blur-sm`, bez ramki i zaokrągleń; wiersze etykieta (muted) + wartość (primary).
- Dodano **przycisk X** zamykający nakładkę (`data-last-salvo-close`), pole dotyku **44×44 px** (`h-11 min-h-[44px] w-11 min-w-[44px]`); zamknięcie ukrywa wynik do następnego trafienia (nowa salwa znów pokazuje nakładkę). Opcja w Ustawieniach bez zmian.

## [0.37.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **„Ostatni ostrzał” jako pływające okno/nakładka mapy po lewej stronie** (`LastSalvoOverlay`, rejestrowane jako `Hud` modułu Ostrzał): półprzezroczysta karta z wynikiem ostatniej salwy (odległość, azymut, przewyższenie, punkt trafienia MGRS/WGS84, wys. trafienia, wysyłka, liczniki potwierdzeń, czas) na lewo od środka mapy (pod HUD siatek).
- **Opcja w Ustawienia → Ogólne**: „Ostatni ostrzał — pływające okno na mapie” (`lastSalvoFloating` w `salva.appearance.v1`, **domyślnie włączona**). Gdy włączona — karta „Ostatni ostrzał” w panelu Ostrzał jest ukryta; po wyłączeniu wraca do panelu.
- Wspólny komponent `LastSalvoReadout` (wiersze wyniku) używany przez panel i nakładkę.

## [0.36.1] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Usunięto opis z szuflady **Rejestr trafień** — zostaje sama tabela z licznikiem w tytule (`Rejestr trafień (N)`).

## [0.36.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Rejestr trafień przeniesiony do osobnej szuflady** — nowy moduł `hits` („Rejestr trafień”, ikona `ClipboardList`, slot na lewym pasku między Ostrzałem a Ustawieniami): tabela trafień przyjętych przez serwer z dziennika wysyłek (czas, punkt, promień, delivered, hitId, potwierdzenia) + opis, licznik w tytule karty `Rejestr trafień (N)`.
- W panelu **Ostrzał** usunięto tabelę rejestru (zostały liczniki „Trafienia potwierdzone” i „Potwierdzenia odbioru” w karcie „Ostatni ostrzał”).
- Klucze i18n: nowe `hits.*`, usunięte `ballistic.hitRegistry*`.

## [0.35.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Generator kodów QR dla Salva RX**: **Ustawienia → Kod QR** (ikona `QrCode`) — formularz `serverUrl` (wss://, wstępnie wypełniany z endpointu Wysyłki), `opID` (wstępnie z Wysyłki), `receiverId` (opcjonalny) i `label` (opcjonalna, max 32 znaki) z podglądem kodu QR i payloadu JSON.
  - Format **JSON** wg `FORMATY_QR.md` (`{ "serverUrl", "opID", "receiverId"?, "label"? }`, UTF-8), korekcja błędów **M**, margines **4 moduły**, ciemny kod na jasnym tle.
  - Walidacja jak w Salva RX: `serverUrl` tylko `wss://`/`ws://` z hostem (dla `ws://` ostrzeżenie), `opID` wg `^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$`, `receiverId` opcjonalny wg `^[a-z0-9._:-]{1,64}$`, `label` ≤ 32 znaki, payload ≤ 2048 znaków; błędy pokazywane na liście zamiast kodu.
  - Konfiguracja generatora zapisywana lokalnie w `salva.qr.config.v1`.
  - Nowa zależność: `uqr` (render SVG po stronie klienta, bez sieci).
- Klucze i18n: `settings.category.qr`, `settings.qr.*`.

## [0.34.1] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Moduł „Warstwy GeoJSON” wyłączony z menu** (`draw`: `rail: false`, dodane `descriptionKey: 'draw.description'`) — moduł i jego kod zostają, ale nie ma go na pasku bocznym; widnieje w **Ustawienia → Moduły** jako „Wyłączony” (obok Narzędzi).

## [0.34.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Przycisk GPS na dole mapy** — przeniesiony z szuflady Lokalizacja na dół mapy, **na prawo od celownika centrowania widoku** (nowy `LocationMapControls` w module `location`): ikona satelity + napis „GPS”, kliknięcie włącza/wyłącza lokalizację, kolor pokazuje status połączenia — **czerwony** (wyłączona / błąd), **pomarańczowy** (łączenie / słaba), **zielony** (dobra).
- **Usunięto szufladę „Lokalizacja”** z lewego paska nawigacji (moduł `location` bez `Panel`, `rail: false`; `LocationPanel.tsx` usunięty) — nakładka pozycji na mapie i przycisk GPS działają dalej.
- **Ukryto moduł „Narzędzia”** w menu (`rail: false`, dodane `descriptionKey` w kontrakcie `SalvaModule`).

### Dodano
- **Ustawienia → „Moduły”** (kategoria z ikoną wtyczki `Plug`) — lista modułów wyłączonych z menu (`hiddenModules` z `modules/registry.ts`): ikona, nazwa, opis, badge „Wyłączony” (na razie: Narzędzia).
- Klucze i18n: `location.gpsShort`, `settings.category.modules`, `settings.modules.*`.

## [0.33.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Rejestr trafień w panelu Ostrzał** — tabela (przewijana w poziomie na telefonie) z wpisów dziennika przyjętych przez serwer (`status: sent` + `hitId`): **Czas**, **Punkt (lat, lon)**, **Promień (m)**, **Delivered**, **hitId**, **Potwierdzenia** (`receiverId (label): status`, np. `receiver-1 (Tablet testowy): acknowledged`); brak potwierdzeń → `—`. Tabela aktualizuje się na żywo po `hit_ack`.
- Limit dziennika wysyłek (`salva.uplink.log.v1`) podniesiony z 30 do **100** wpisów (rejestr i liczniki obejmują do 100 ostatnich trafień/wysyłek).
- Nowe klucze i18n: `ballistic.hitRegistry*`.

## [0.32.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Hit counter w Salvie — potwierdzenia odbioru (ack)**:
  - po przyjęciu trafienia (GET `ok` z `hitId`) Salva otwiera połączenie WebSocket do tego samego serwera jako **obserwator** (`{"type":"register","opID":...,"role":"observer"}`) i nasłuchuje `hit_ack` (kto potwierdził odbiór: `id`, `label`, `status`, `timestamp`, `ackCount`),
  - nasłuch żyje okno **150 s** od ostatniego trafienia (TTL operacji 120 s + zapas) i zamyka się sam; nie wysyła `hit`/`ack`/pozycji — Salva nadal jest bezstanowa poza tym oknem,
  - dziennik wysyłek (Ustawienia → Wysyłka) pokazuje `hitId` i listę potwierdzeń (`receiverId (label): status`), zapisywane w `salva.uplink.log.v1`,
  - panel **Ostrzał**: nowe odczyty „Trafienia potwierdzone: X / Y” oraz „Potwierdzenia odbioru: N” (liczone z dziennika wysyłek).
- **Serwer — rola `observer` w WebSocket** (`salva-hit-relay`): `register` z `role: "observer"` (domyślnie `receiver`) podłącza nasłuch do **istniejącej** operacji, otrzymuje `hit_ack`, nie jest liczony w `delivered`, nie tworzy operacji i nie podtrzymuje TTL (`heartbeat` obserwatora nie odświeża operacji); `registered` zwraca `role`. Test integracyjny +1 (10/10).
- `UplinkAckPort` (`src/lib/platform`) — port nasłuchu potwierdzeń (web: WebSocket, reconnect co 2 s, `buildUplinkWsUrl`).

### Zweryfikowano
- Lokalnie: Salva (przeglądarka) + lokalny relay (3100) + odbiornik WS `receiver-1`/„Tablet testowy”: strzał → `hit` z `hitId` → `ack` → Salva dostała `hit_ack` (`acknowledged`), wpis w dzienniku ma `hitId` i potwierdzenie, liczniki `confirmed: 1`, `acks: 1`; `delivered` nie wlicza obserwatora Salvy.

## [0.31.0] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Salva wysyła teraz do Salva Hit Relay**: `GET <endpoint>?opID=<opID>&id=<trackerId>&lat=<lat>&lon=<lon>&hit_radius=<metry>&time=<epoch s>` po uderzeniu pocisku (koniec animacji lub od razu przy animacji OFF).
  - `hit_radius` = `SalvoResult.radiusM` (promień obszaru uderzenia/rozrzutu w metrach, format 1 miejsce po kropce),
  - konfiguracja Ustawienia → Wysyłka: endpoint (GET `/salva-hit`), **Operation ID (opID)**, identyfikator zgłoszenia (`id`), zapis w `salva.uplink.config.v1` (migracja starych zapisów),
  - usunięto `mode: 'no-cors'` — nowy serwer ma CORS, więc Salva czyta odpowiedź: `ok` → status **Wysłano** z `delivered`, `ignored` → nowy status **Zignorowano (brak odbiornika)**, błędy HTTP/sieci → **Błąd wysyłki**,
  - dziennik wysyłek pokazuje `hit_radius` w payloadzie; etykieta w panelu Ostrzał: „GET /salva-hit (dziennik wysyłek)”.
- Zaktualizowane `UPLINK.md`, `README.md` i `salva-hit-relay/README.md`.

### Zweryfikowano
- End-to-end z lokalnym Salva Hit Relay (port 3100) + odbiornik WS zarejestrowany na `salva-demo`: strzał moździerzem 600 m, po uderzeniu odbiornik dostał `{"type":"hit","opID":"salva-demo","id":"salva-trafienie","lat":52.23493,"lon":21.012851,"hit_radius":21,...}`, a dziennik Salva wpis `sent` / „Wysłano (delivered: 1)”.

## [0.30.12] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Obracanie LPM przy odległości > 50 km od lokalizacji**: czułość obrotu ustawiona na **0,03°/px** — 100 px ruchu myszy obraca mapę o **3°**. Poniżej 50 km działa dotychczasowa progresja (`8000 m / odległość`, maks. 1°/px).

## [0.30.11] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- Minimalna czułość obrotu LPM przy bardzo daleko wysuniętej kotwicy obniżona z 0,15 do **0,07°/px** — 100 px ruchu myszy obraca mapę o **7°** (zamiast 15°). Pozostała część progresji (`8000 m / anchorDistanceM`, maks. 1°/px) bez zmian.

## [0.30.10] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Progresywna czułość obrotu LPM w trybie kotwicy 3D**: liczba stopni na piksel maleje wraz z odległością kotwicy od lokalizacji — `clamp(8000 m / anchorDistanceM, 0,15…1)` °/px. Przy typowym starcie (do ~8 km) zostaje 1°/px, przy 20 km ~0,4°/px, przy 50 km ~0,16°/px, przy bardzo dalekim wysunięciu minimum 0,15°/px (100 px obrotu ≈ 15° zamiast 100°). Dzięki temu przy dalekim wysunięciu mapa nie „ucieka” zbyt szybko przy ruchu myszy.

## [0.30.9] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Kotwica 3D modelowana w terenie zamiast punktem ekranu**: po początkowym ustawieniu (lokalizacja 20% pod środkiem) zapamiętywana jest **odległość w terenie** od lokalizacji do środka mapy wzdłuż bieżącego bearingu (`anchorDistanceM`). Dzięki temu:
  - LPM w pionie zmienia tę odległość w metrach (na podstawie metrów/piksel i przechyłu) — można przesuwać mapę w przód dowolnie daleko (limit 20 000 km), także gdy lokalizacja jest już za kamerą; nic się nie „składa” w projekcji,
  - zoom (kółko) skaluje mapę wokół celownika, środek i odległość kotwicy bez zmian — nie gubi już pozycji po głębokim wysunięciu,
  - obrót (bearing) obraca środek mapy po okręgu wokół lokalizacji (stała odległość), pitch nadal tylko pochyla kamerę.
  - Kolejny ruch LPM po zoomie nie cofa już celownika w okolice lokalizacji.

## [0.30.8] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Zoom kółkiem w trybie kotwicy nie jest już mylony z panem**: `onMove` ignoruje zdarzenia `move`, w których zmienił się zoom (obsługuje je `onZoom` przez zapamiętanie nowego offsetu kotwicy). Wcześniej przy realnym zoomie korekta kotwicy mogła „walczyć” z zoomem i przesuwać środek mapy (wyglądało to jak unoszenie kamery w górę/dół zamiast przybliżania w kierunku patrzenia).
- Krok zoomu kółkiem zwiększony dwukrotnie (`deltaY * 0,004`, clamp ±2) — wyraźniejsze przybliżanie/oddalanie wokół celownika, pitch i obrót bez zmian.

## [0.30.7] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Kotwica 3D może schować się praktycznie dowolnie głęboko pod ekranem**: limit `ANCHOR_OFFSET_MAX` podniesiony z 10 do **100** wysokości mapy pod środkiem — przesuwanie mapy do przodu LPM nie blokuje się już wcześniej.
- **Kółko (zoom) skaluje mapę w kierunku patrzenia (wokół celownika), a nie „unosi” celownika**: zdarzenie `zoom` nie przesuwa już środka mapy do przodu; środek ekranu (punkt pod celownikiem) zostaje na miejscu, a lokalizacja na pionowej osi przesuwa się naturalnie z perspektywą (nowy offset jest zapamiętywany do kolejnych gestów). Obrót (bearing) nadal utrzymuje kotwicę w miejscu, a zmiana rozmiaru mapy — jak wcześniej.

## [0.30.6] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Czulsze przesuwanie LPM w trybie kotwicy 3D**: czułość pionowa podwojona (`2 / max(0,25, cos(pitch))`, czyli 2× przy widoku z góry do ~8× przy pitch 75°), a obrót w poziomie przyspieszony z 0,5 do **1° na piksel**. Pitch nadal niezmieniany przez LPM; kotwica i pionowa oś bez zmian.

## [0.30.5] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Prawy przycisk myszy w trybie kotwicy tylko pochyla kamerę (pitch) i obraca wokół lokalizacji — nie przesuwa już mapy do przodu**: zdarzenie `pitch` nie wywołuje korekty środka mapy; lokalizacja pozostaje na pionowej osi celownika (x = środek), a jej położenie w pionie zmienia się naturalnie z perspektywą (nowy offset jest zapamiętywany do kolejnych gestów LPM/zoom/obrót). Obrót (bearing) nadal odbywa się wokół zakotwiczonej lokalizacji, zoom i zmiana rozmiaru też utrzymują kotwicę. Zaktualizowana podpowiedź w Ustawieniach → Ogólne.

## [0.30.4] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Celowanie 3D — pionowe przeciąganie LPM czulsze przy horyzoncie**: zamiast tłumiącego `cos²(pitch)` mnożnik czułości to teraz `1 / max(0,25, cos(pitch))` (od 1× przy widoku z góry do 4× przy pitch 75°). Przy prawie poziomej kamerze mapa daje się swobodnie przesuwać lewym przyciskiem wzdłuż osi. Kąt patrzenia (`maxPitch` 75°) i poziomy obrót LPM bez zmian.

## [0.30.3] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Celowanie 3D — czułość pionowego przeciągania LPM zależna od przechyłu**: krok offsetu kotwicy na piksel jest mnożony przez `cos²(pitch)` (min 0,05). Przy kamerze blisko horyzontu (pitch ~75°) ten sam piksel ekranu odpowiada znacznie większej zmianie odległości w terenie (≈ 1/cos² pitch), więc przeciąganie jest teraz proporcjonalnie wolniejsze/precyzyjniejsze, a przy widoku z góry (pitch 0°) bez zmian. Kąt patrzenia (`maxPitch` 75°) i poziomy obrót LPM bez zmian.

## [0.30.2] — 2026-12-19 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Celowanie 3D — poluzowany limit zepchnięcia lokalizacji pod ekran**: `ANCHOR_OFFSET_MAX` zwiększony z 2 do **10** wysokości mapy pod środkiem (punkt można przesunąć praktycznie dowolnie daleko pod dolny brzeg; kotwica nadal działa wirtualnie na przedłużeniu pionowej osi celownika, a obrót/przechył/zoom są liczone wokół niej). Minimalny offset bez zmian (5% pod środkiem).

## [0.30.1] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Celowanie 3D — punkt lokalizacji może zniknąć pod dolną krawędzią ekranu**: górny limit offsetu kotwicy podniesiony z 0,45 do **2,0** wysokości mapy pod środkiem (`ANCHOR_OFFSET_MAX = 2` w `lib/map/api.ts`). Przeciąganie LPM w dół pozwala zepchnąć punkt poza ekran; kotwica działa wtedy wirtualnie na przedłużeniu pionowej osi celownika — obrót, przechył i zoom nadal liczone są wokół tej pozycji, a pionowa linia celownika pozostaje z nią współliniowa. Minimalny offset bez zmian (5% pod środkiem — punkt nie przechodzi nad środek celownika). Zaktualizowana podpowiedź w Ustawieniach → Ogólne.

## [0.30.0] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Salva Hit Relay** (`salva-hit-relay/`) — nowy, osobny serwer trafień na bazie `Node_GPS_Relay` (Node.js + `ws`, jeden port HTTP+WS):
  - `GET /salva-hit?opID=...&id=...&lat=...&lon=...&hit_radius=...&time=...` — walidacja parametrów (`opID` 1–64 `[A-Za-z0-9._:-]`, `id` lowercase, `lat`/`lon` dziesiętne, `hit_radius` w metrach 0…`MAX_HIT_RADIUS_M`, `time` epoch s/ms), CORS + `OPTIONS 204`, odpowiedzi `ok`/`ignored`/błędy, limit zgłoszeń;
  - WebSocket odbiornika: `register`/`heartbeat` po `opID`, rozsyłanie `hit` tylko do odbiorników danego `opID`, TTL operacji 120 s (odświeżany heartbeatem lub trafieniem), `operation_expired`, ping/pong;
  - strona testowa `test-client/index.html` (połączenie WS, rejestracja `opID`, symulacja trafienia GET, tabela odebranych trafień);
  - testy integracyjne (`npm test` — 6 testów: przekazanie, izolacja `opID`, `ignored`, walidacja 400, CORS/404/405, heartbeat);
  - Docker: `Dockerfile`, `docker-compose.yml` (hit-relay + Caddy HTTPS/WSS), `docker-compose.mikrus.yml` (host network, IPv6, port np. 40258), `deploy/Caddyfile`, `.env.example`, `README.md`.
- `UPLINK.md` zaktualizowany o informację o nowym serwerze.

## [0.29.0] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Realna wysyłka punktu trafienia do serwera GPS relay (`Node_GPS_Relay`)** — adapter `UplinkPort` w `src/lib/platform/web.ts` wysyła po zakończeniu animacji pocisku (lub od razu przy wyłączonej animacji) zapytanie:
  `GET <endpoint>?id=<trackerId>&lat=<lat 6 miejsc>&lon=<lon 6 miejsc>&time=<epoch sekundy>`
  (protokół OsmAnd `/osmand`: wymagane `id`, `lat`, `lon`, `time`; opcjonalne `alt`/`speed`/`bearing`/`batt` nie są na razie wysyłane). `time` pochodzi z chwili uderzenia (`at / 1000`).
- Ustawienia → Wysyłka: pola **„Adres endpointu (GET /osmand)”** (np. `https://horizongps.bieda.it/osmand`) i **„Kod trackera (id)”** (np. `salva-trafienie`, zapisywany małymi literami); usunięto pola nagłówka autoryzacji (serwer ich nie wymaga, a custom nagłówki wymuszałyby preflight CORS/405). Zapis w `salva.uplink.config.v1` (`endpoint`, `trackerId`), wsteczna migracja starych zapisów.
- Wysyłka z przeglądarki używa `fetch(..., { mode: 'no-cors', cache: 'no-store' })`, bo serwer relay nie wysyła nagłówków CORS — żądanie GET dochodzi, a odpowiedź jest nieprzejrzysta (dziennik pokazuje „Wysłano GET /osmand (bez odczytu odpowiedzi — CORS)”). Brak endpointu → wpis `mock` „Brak endpointu — wpis tylko lokalny”; brak kodu trackera → błąd „Brak kodu trackera (id)”.

### Zweryfikowano
- End-to-end z lokalnym `Node_GPS_Relay` (`node src/server.js`, port 3000) + klient WS zarejestrowany na `salva-trafienie`: po strzale moździerzem 600 m (animacja 3,3 s) pozycja dotarła do klienta WS dopiero po uderzeniu: `{"tracker":"salva-trafienie","lat":52.235007,"lon":21.012883,"source":"osmand"}`, a wpis dziennika Salva miał status `sent`.

## [0.28.6] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Kotwica przy dużym przechyle (prawie poziomej kamerze)**: zamiast iteracyjnego `project`/`unproject` (które przy pitch ≈ 74–75° przestawało zbiegać i powodowało przeskoki/„powrót” widoku do lokalizacji na ekranie) stosowana jest dokładna korekta w jednym kroku: `Q = unproject(żądany piksel)` i przesunięcie środka kamery o `P − Q` w Merkatorze (`MercatorCoordinate`). Kilka powtórzeń wyrównuje wpływ terenu (DEM). Lokalizacja trzyma się teraz dokładnie 20% pod środkiem (lub na offsecie ustawionym LPM) również przy pitch 74,5°.

## [0.28.5] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Ręczne wskazywanie pozycji (mock GPS) w trybie celowania 3D**: kotwica jest teraz aktywna tylko przy trwałym picku celownika (`activePickStayActive`), a tymczasowe wskazywanie pozycji („Wskaż na mapie” / ręczne ustawienie stanowiska) chwilowo ją zawiesza. Można normalnie przesunąć mapę pod celownik (LPM pan), zatwierdzić nową pozycję przyciskiem „Zatwierdź”, a po zatwierdzeniu kotwica wraca automatycznie w nowym punkcie (lokalizacja znów na dolnej części pionowej osi celownika, a pick Ostrzału jest przywracany).

## [0.28.4] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Płynne przeciąganie LPM w trybie celowania 3D**: aktualizacja pozycji (np. kolejny fix GPS/mock) nie resetuje już kotwicy — `setMapAnchor` przy aktywnej kotwicy zmienia tylko współrzędne punktu, zachowując offset ustawiony LPM i nie przerywając przeciągania (wcześniej cleanup efektu przy zmianie pozycji zdejmował kotwicę i wracał do domyślnych 20% pod środkiem, co powodowało przeskoki).
- **Zoom kółkiem w trybie kotwicy**: natywny `scrollZoom` (zoom pod kursorem) jest na czas kotwicy wyłączony; kółko skaluje widok wokół kotwicy bez przesuwania środka pod kursor i bez przeskoków — lokalizacja zostaje na dolnej części pionowej osi celownika, a zoom płynnie przybliża/oddala mapę (pitch bez zmian).

## [0.28.3] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Zmieniono
- **Lewy przycisk myszy w trybie celowania 3D robi teraz coś innego niż prawy**: przeciąganie w pionie „chwyta” mapę i przesuwa ją w naszą stronę wzdłuż pionowej osi (zmienia położenie lokalizacji na dolnej części osi celownika, 1:1 w pikselach, w granicach 5–45% wysokości pod środkiem), a przeciąganie w poziomie obraca mapę wokół kotwicy. **Pitch nie jest zmieniany przez LPM** — obrót i przechył pozostają na prawym przycisku. Offset kotwicy ustawiony LPM jest zachowywany przy aktualizacji pozycji GPS/mock.
- Zaktualizowana podpowiedź w Ustawieniach → Ogólne oraz `README.md`.

## [0.28.2] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Zawieszanie strony w trybie celowania 3D** (gdy celownik/środek mapy trafiał w lokalizację użytkownika): korekta kotwicy nasłuchuje teraz osobno `rotate`, `pitch`, `zoom`, `resize` oraz `move`, a własne `jumpTo` (które emituje tylko `move`) jest ignorowane po zapamiętanym środku — koniec z pętlą zdarzeń. Korekta iteracyjna ma większy limit (24) i tolerancję 0,75 px, więc kotwica trzyma się dokładnie także przy dużym przechyle.
- **Lewy przycisk myszy w trybie kotwicy obraca i przechyla kamerę** wokół lokalizacji (wcześniej LPM nie robił nic, bo `dragPan` jest wyłączony). Prawy przycisk działa jak dotychczas; kliknięcia po przeciągnięciu LPM są tłumione, żeby nie wybierały przypadkiem celu.

## [0.28.1] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Poprawiono
- **Celowanie 3D**: celownik nie jest już wycelowany w lokalizację użytkownika. Lokalizacja leży teraz na **dolnej części pionowej osi celownika** — 20% wysokości mapy pod środkiem ekranu (`offsetYRatio: 0.2`), a środek celownika celuje w punkt przed użytkownikiem (zgodnie z bearingiem). `setMapAnchor` w `lib/map/api.ts` utrzymuje kotwicę w stałym punkcie ekranu iteracyjnie przez `project`/`unproject` (uwzględnia obrót, przechył i zoom), a obrót/przechył/zoom mapy nadal odbywają się wokół lokalizacji; pan pozostaje zablokowany.

## [0.28.0] — 2026-12-18 (gałąź `feature/3d-anchored-aim`)

### Dodano
- **Celowanie 3D — kotwica w mojej pozycji** (Ustawienia → Ogólne, domyślnie wyłączone, zapis w `salva.appearance.v1` jako `anchorAimToLocation`): gdy aktywny jest celownik środkowy (tryb Ostrzał) i istnieje pozycja użytkownika (GPS lub mock), mapa jest **zakotwiczona w punkcie lokalizacji** — środek mapy trzyma się tej pozycji, więc pionowa oś celownika przechodzi przez lokalizację. Dozwolone są obrót (bearing), przechył (pitch) i zoom wokół kotwicy; **pan jest zablokowany** (`dragPan` wyłączony + korekta środka na zdarzeniu `move` w `lib/map/api.ts` → `setMapAnchor`). Wyłączenie trybu, wyjście z celownika lub brak pozycji zdejmuje kotwicę i przywraca przesuwanie mapy.
- Przy włączonym trybie bez pozycji GPS/mock w Ustawieniach → Ogólne (pod przełącznikiem, bez linii podziału) pojawia się komunikat „Brak pozycji — ustaw GPS lub lokalizację ręczną (mock), aby tryb działał.”.

## [0.27.3] — 2026-12-18 (gałąź `refactor/map-contract`)

### Dodano
- **Kliknięcie w kompas ustawia północ u góry ekranu** — kompas jest teraz przyciskiem (`aria-label` „Ustaw północ u góry ekranu”) z polem 48 px i delikatnym tłem hover; kliknięcie płynnie obraca mapę do `bearing = 0` (`easeTo({ bearing: 0, duration: 450 })` przez fasadę `lib/map/api`), a igła kompasu obraca się razem z mapą. Przechył (pitch) i zoom nie są zmieniane.

## [0.27.2] — 2026-12-18 (gałąź `refactor/map-contract`)

### Refaktor (bez zmian funkcjonalnych)
- **Fasada mapy `src/lib/map/api.ts`**: moduły operują już tylko na warstwach/źródłach/kamerze/projekcji/elewacji przez funkcje fasady (`upsertGeoJsonSource`, `addLayerIfMissing`, `setLayerPaintProperty`, `fitBounds`, `flyTo`, `getViewport`, `onMapViewChange`, `projectLngLat`, `queryElevationAt` itd.) i typ `MapLayerSpec`; surowa instancja MapLibre żyje wyłącznie w wewnętrznym `src/lib/map/instance.ts` (dostęp tylko dla `lib/map` i `map-core`).
- **`useMapRuntime` nie eksportuje już `map`** — stan runtime to tylko `ready`, `center`, `centerElevM`, `bearing` i stan wskazywania. Moduły (poza `map-core`) nie importują `maplibre-gl` ani `lib/map/layers.ts` (został tam tylko `buildBaseStyle`).
- **`ballistic/store.ts` bez zależności od mapy** — elewacje pobiera przez `queryElevationAt(lat, lon)`. `LocationPanel` (flyTo), `DevSettingsCategory` (środek mapy/rozmiar canvasu/elewacja), `BallisticOverlay`, `FlightArcOverlay`, `GridOverlay`, `DrawOverlay`, `LocationOverlay`, `ToolsOverlay` przepisane na fasadę.
- **`MapStage` nie usuwa już źródła `'salva-location'`** — sprzątanie należy do modułu lokalizacji, a `map.remove()` niszczy resztę.
- **Shell nie zna już modułu Ostrzał**: manifest `SalvaModule` dostał opcjonalne `useRailActive` i `onRailSelect`; `LeftRail` renderuje elementy przez komponent `RailItem` (hook per moduł), a `App.tsx` nie zawiera `'ballistic'` ani `useFireModeStore`. Logika trybu Ostrzał przeniesiona do `modules/ballistic/index.ts`.
- `GridOverlay` używa `platform.clock.now()` zamiast `performance.now()`.

## [0.27.1] — 2026-12-18 (gałąź `refactor/map-contract`)

### Zmieniono
- Przycisk „Wyjdź z trybu ostrzału” na mapie przebudowany na styl karty współrzędnych (**flat look**): prostokąt bez zaokrągleń, bez obramowania i bez cienia, ciemne półprzezroczyste tło z delikatnym blur; czerwona ikona X i biały tekst bez zmian, pole dotyku nadal 44 px.

## [0.27.0] — 2026-12-18 (gałąź `refactor/map-contract`)

### Zmieniono
- Karta współrzędnych (HUD siatek): wartości wyświetlane na **biało** (`--text-primary`) niezależnie od koloru siatki na mapie; etykiety (MGRS/UTM/WGS84/Wys.) szare. Tło to **prostokąt bez zaokrągleń, bez obramowania i bez cienia**.
- W MGRS i UTM ostatnie klastry cyfr (easting/northing) są **nieco większe** (12 px) od przedrostka (strefa/pas/kwadrat — 10 px): np. `34U EC` 10 px + `11805 89337` 12 px, `34N` 10 px + `511805E 5789338N` 12 px. WGS84 i wysokość bez zmian rozmiaru.

## [0.26.2] — 2026-12-18 (gałąź `refactor/map-contract`)

### Poprawiono
- Etykiety skali azymutu przesunięte tuż nad kreski podziałki (2 px przerwy nad najdłuższymi kreskami; `top: 15 px` w kontenerze 46 px) — zamiast pustej przerwy na górze skali.

## [0.26.1] — 2026-12-18 (gałąź `refactor/map-contract`)

### Poprawiono
- Skala azymutu: obniżona względem górnej krawędzi mapy (22 px; na wąskiej mapie 72 px), żeby nie nachodzić na górne etykiety siatki.
- Etykiety skali rysowane są **nad pionową linią celownika** (skala montowana po liniach celownika, własna warstwa `z-20`, nieprzezroczysty chip), a zdublowany wskaźnik środka skali usunięty — zniknął artefakt na przecięciu skali i linii celownika.
- Gdy celownik ma kolor czarny, **cyfry stopni skali są białe** (`#f2f2f2`); kreski skali pozostają w kolorze celownika. Przy blokadzie poza zasięgiem (celownik czerwony) etykiety są czerwone.
- Warstwa celownika podniesiona do `z-[25]`, a pasek skali ma `pointer-events-auto` — nie jest już „przeklikiwany” do canvasu mapy (celownik nadal pozostaje `pointer-events-none`, żeby można było przesuwać mapę pod spodem).

## [0.26.0] — 2026-12-18 (gałąź `refactor/map-contract`)

### Dodano
- **Skala azymutu na celowniku** (`src/components/AzimuthScale.tsx`) z przełącznikiem w Ustawieniach → Ogólne („Skala azymutu na celowniku”, domyślnie włączona, zapis w `salva.appearance.v1`): na górze mapy, w miejscu gdzie kończy się pionowa linia celownika środkowego, pojawia się pozioma taśma azymutu w kolorze aktualnego celownika (również czerwona przy blokadzie poza zasięgiem). Cienkie kreski włosowe co 5° (dłuższe co 10°), linia bazowa i wskaźnik środka; nad kreskami etykiety w stopniach co 10° stylizowane jak etykiety siatki mapy (monospace, ciemny chip, kolor celownika). Środek skali pokazuje azymut, w który wskazuje góra ekranu — taśma płynnie przesuwa się przy obrocie mapy (2D i 3D, na podstawie `bearing` z runtime). Na wąskiej mapie (< 720 px, np. telefon) skala schodzi pod kartę HUD, żeby nie nachodzić na współrzędne.

## [0.25.1] — 2026-12-18 (gałąź `refactor/map-contract`)

### Zmieniono
- **Kompas** powiększony (ikona 30 → **44 px**, pole 48 px) i **pozbawiony tła, obramowania i cienia karty** — zostaje sam obracający się kursor północy z delikatnym cieniem pod ikoną dla czytelności na mapie. Karta współrzędnych zachowuje swój styl.
- Karta współrzędnych (HUD siatek): `z-30` oraz `pointer-events-auto` — jest wyraźnie nad canvasem mapy i nie jest „przeklikiwana” do mapy (przeciąganie mapy w obszarze karty nie przesuwa już widoku). Poprawiony nieprawidłowy zapis `max-width` (`calc` bez spacji) na `calc(100%_-_16px)`.

## [0.25.0] — 2026-12-18 (gałąź `refactor/map-contract`)

### Dodano
- **Prosty kompas na mapie** — kursor wskazujący północ, umieszczony na górze mapy **na prawo od karty ze współrzędnymi** (MGRS/UTM/WGS84 + wysokość), w tym samym stylu co karta (ciemne tło, delikatne obramowanie, 38 × 38 px). Obraca się płynnie wraz z mapą (CSS `transform: rotate(-bearing)`, przejście 120 ms) — obrót mapy jest udostępniany przez `bearing`/`setMapBearing` w `src/lib/map/runtime.ts` i aktualizowany na zdarzeniu `rotate` w `MapStage`.
- Ikona centrowania na lokalizacji w lewym dolnym rogu mapy powiększona o 50% (20 → 30 px, pole dotyku nadal 44 × 44 px).

## [0.24.0] — 2026-12-18 (gałąź `refactor/map-contract`)

### Dodano
- **Przycisk centrowania widoku na lokalizacji użytkownika** na mapie: samodzielna ikona celownika (`Crosshair`) bez tła i obramowania, w **lewym dolnym rogu obszaru mapy** (12 px od lewej, 16 px od dołu, pole dotyku 44 × 44 px, delikatny cień pod ikoną dla czytelności). Ponieważ leży wewnątrz obszaru mapy (a nie okna), nie zasłania jej wysuwana szuflada. Kliknięcie płynnie centruje mapę na pozycji GPS lub mock GPS (z zachowaniem zoomu); bez pozycji przycisk jest nieaktywny i przygaszony.

## [0.23.2] — 2026-12-18 (gałąź `refactor/map-contract`)

### Zmieniono
- Kolor z sekcji „Linia lotu pocisku” (Ustawienia → Wygląd) dotyczy wyłącznie **płaskich linii rysowanych po mapie** w czasie animacji (linia wiodąca + przerywany ślad); po uderzeniu linia strzału nadal jest biała.
- **Parabola na zasłonie 3D** (`FlightArcOverlay`) ma z powrotem stałe, standardowe kolory: ślad `#ededed`, odcinek wiodący `#ffffff`, punkt pocisku biały — niezależnie od wybranego koloru linii na mapie. Zaktualizowana podpowiedź w Ustawieniach → Wygląd.

## [0.23.1] — 2026-12-18 (gałąź `feature/dispersion-cone`)

### Zmieniono
- **Usunięto czerwień z wyboru koloru celownika** (Ustawienia → Wygląd: czarny, zielony, biały). Czerwień `#f87171` służy wyłącznie jako oznaczenie celownika zablokowanego (poza zasięgiem); stary zapis `crosshairColor: "red"` jest traktowany jak domyślny czarny.
- Kolor z sekcji „Linia lotu pocisku” wpływa teraz zarówno na **płaską linię wiodącą**, jak i na **przerywany ślad** za pociskiem na mapie (`salva-ballistic-flight-lead` + `salva-ballistic-flight-trail`) oraz na ślad i odcinek wiodący paraboli na zasłonie (`FlightArcOverlay`); punkt pocisku pozostaje biały.
- Poprawiono nieprawidłowy zapis `calc()` w `max-width` paska wskazywania (`PickBanner`) — długie podpowiedzi są teraz poprawnie ograniczane do szerokości mapy.
- Suwak „Siła zaciemnienia” jest częścią tej samej grupy co przełącznik „Zaciemnienie poza pierścieniem” — zniknęła linia podziału między włączoną opcją a jej suwakiem.

## [0.23.0] — 2026-12-18 (gałąź `feature/dispersion-cone`)

### Dodano
- **Kolor płaskiej linii wiodącej w locie** w Ustawieniach → Wygląd (sekcja „Linia lotu pocisku”): ciemny szary `#666666` (domyślny), szary `#8c8c8c`, jasny `#ededed`, cyjan `#67b8cc`; zapis w `salva.appearance.v1` jako `flightLeadColor`. Po uderzeniu linia strzału nadal robi się biała.
- **Suwak siły zaciemnienia** poza pierścieniem zasięgu (Ustawienia → Wygląd, widoczny po włączeniu „Zaciemnienia poza pierścieniem”): zakres **5–50%** z krokiem **5%** (domyślnie 5%), z podziałką i podglądem procentu w podpowiedzi; zapis jako `rangeRingDimPercent`.

### Zmieniono
- Domyślny kolor linii wiodącej w locie zmieniony z `#8c8c8c` na ciemniejszy szary `#666666`; krycie maski zaciemnienia jest teraz liczone z percentyla (właściwość `opacity` feature) zamiast stałej.

## [0.22.1] — 2026-12-18 (gałąź `feature/dispersion-cone`)

### Zmieniono
- Przełączniki w menu (Ustawienia): stan wyłączony ma teraz **szary tor** (`#3a3a3a`) i **szary suwak** (`--text-muted`) zamiast białego tła, plus mały **krzyżyk „×”** po prawej stronie toru jako wyróżnik stanu wyłączonego. Stan włączony bez zmian.

## [0.22.0] — 2026-12-18 (gałąź `feature/dispersion-cone`)

### Dodano
- Przełącznik **„Zaciemnienie poza pierścieniem”** w Ustawieniach → Wygląd (domyślnie wyłączony, zapis w `salva.appearance.v1` jako `rangeRingDimOutside`): przygasza mapę o **5%** poza pierścieniem zasięgu (na zewnątrz okręgu maksymalnego zasięgu i wewnątrz okręgu minimalnego zasięgu), podświetlając sam pierścień. Działa tylko wtedy, gdy pierścień zasięgu jest rysowany; wysokość jest stałą `RANGE_DIM_OUTSIDE_OPACITY` w `BallisticOverlay.tsx`.

## [0.21.1] — 2026-12-18 (gałąź `feature/dispersion-cone`)

### Dodano
- Przełącznik **„Linia stożka rozrzutu”** w Ustawieniach → Ogólne (zaraz pod „Animacja toru pocisku”, domyślnie włączony, zapis w `salva.appearance.v1` jako `dispersionConeVisible`). Wyłączenie ukrywa dwie zielone linie stożka od stanowiska do krawędzi obszaru celu; samo koło obszaru celowania i losowanie trafienia działają bez zmian.

## [0.21.0] — 2026-12-18 (gałąź `feature/dispersion-cone`)

### Dodano
- **Rozrzut zależny od odległości i środka ogniowego**: promień obszaru celowania = odległość od stanowiska do środka celu × średni rozrzut profilu (`dispersionFraction` w `fireSupport.ts`): moździerz **3,5%**, artyleria klasyczna **2,5%**, artyleria rakietowa **2,0%** zasięgu. Bliższy cel = mniejszy obszar i większa szansa trafienia blisko punktu celowania; dalszy cel = większy obszar.
- **Stożek rozrzutu** na mapie: dwie zielone linie od stanowiska do obu krawędzi obszaru na celu; obszar celu na mapie i w panelu przelicza się na bieżąco przy zmianie odległości, pozycji lub środka ogniowego.
- Punkt trafienia losowany w obszarze rozrzutu (zapisany w salwie jako `radiusM`); w panelu odczyt „Rozrzut (promień)” i podpowiedź o procencie zasięgu.

### Zmieniono
- Usunięto ręczny suwak „Promień obszaru” (`setRadiusM`) — obszar celowania wynika wyłącznie z odległości i profilu środka ogniowego.

## [0.20.1] — 2026-12-18 (gałąź `feature/parabola-3d`)

### Zmieniono
- Płaska linia wiodąca toru pocisku na mapie w trakcie lotu jest **szara** (`#8c8c8c`); po uderzeniu pełna linia strzału rozjaśnia się na **białą** (`#ffffff`).
- Pasek wskazywania (`PickBanner`, np. „Przesuń mapę, aby ustawić stanowisko w celowniku” z Zatwierdź/Anuluj) przeniesiony z lewego górnego rogu na **dół/środek obszaru mapy** (wyśrodkowany, 18 px od dolnej krawędzi).

## [0.20.0] — 2026-12-18 (gałąź `feature/parabola-3d`, prototyp)

### Dodano
- **Wizualna parabola lotu pocisku na pionowej zasłonie** (`FlightArcOverlay`, SVG nad mapą, bez nowych zależności): wzdłuż osi strzału stoi półprzezroczysta „zasłona” (gradient biało-błękitny), a na niej animowana jest parabola ruchu pocisku — przebyty ślad paraboli (przerywana linia), krótki jasny wiodący odcinek i świecący punkt pocisku. Rysowana wyłącznie do aktualnej pozycji pocisku, więc punkt trafienia pozostaje ukryty do uderzenia. Położenie rzutowane przez `map.project` w każdym kroku animacji, więc zasłona i parabola podążają za ruchem, zoomem, obrotem i przechyłem kamery (widoczna także w widoku 3D). Wysokość łuku skalowana względem długości toru na ekranie (35%, 48–280 px). To iluzja wizualna, nie symulacja balistyki — dotychczasowe zasady lotu, odliczania, blokady strzału i anulowania bez zmian.

## [0.19.1] — 2026-12-18

### Zmieniono
- Animacja toru pocisku: wiodąca długa kreska skrócona z 12% do **8%** długości toru.
- Odliczanie „Pocisk w locie… Uderzenie za X s” przeniesione na **dół/środek obszaru mapy** (18 px od dolnej krawędzi mapy, wyśrodkowane); usunięte z prawego górnego rogu przycisków mapy i z panelu Ostrzał.

## [0.19.0] — 2026-12-18

### Dodano
- **Animacja toru pocisku** z przełącznikiem w Ustawieniach → Ogólne („Animacja toru pocisku”, domyślnie włączony, zapis w `salva.appearance.v1`):
  - punkt trafienia jest losowany od razu, ale **ukryty do uderzenia** — przed pociskiem nic nie jest rysowane, linia do celu jest wirtualna,
  - po wirtualnym torze porusza się **jedna długa kreska** (wiodący pocisk) zostawiająca za sobą **ślad z przerywanej linii** (przebyty fragment),
  - odliczanie „Pocisk w locie… Uderzenie za X s” w panelu i przy przyciskach mapy,
  - po uderzeniu pojawia się punkt trafienia i pełna przerywana linia, a wynik „Ostatni ostrzał”, historia i wpis wysyłki powstają z chwilą uderzenia,
  - w trakcie lotu kolejny strzał jest zablokowany; wyjście z trybu Ostrzał przerywa lot bez zapisu salwy i bez wysyłki; wyłączenie animacji w trakcie lotu kończy go natychmiast,
  - przy wyłączonej animacji zachowanie dotychczasowe: od razu linia i punkt trafienia.
- Czas lotu wyliczany z profilu środka (`projectileSpeedMps`: moździerz 180 m/s, artyleria 600 m/s, rakiety 1000 m/s) i odległości, ograniczony 1,5–6 s (`computeFlightDurationMs` w `fireSupport.ts`).

### Zmieniono
- **Tryb Ostrzał jest trybem domyślnym po uruchomieniu aplikacji** (aktywny od startu: celownik i przyciski mapy widoczne od razu). Wyjście z trybu możliwe **wyłącznie** przyciskiem X „Wyjdź z trybu ostrzału” na mapie.
- Ikona Ostrzał w lewym pasku nigdy nie wychodzi z trybu — tylko otwiera/zwija panel Ostrzału (a gdy tryb wyłączono X-em, kliknięcie włącza go z powrotem). Ikona S, strzałka „Zwiń”, inne moduły także nie wyłączają trybu.
- `BallisticOverlay`: nowy source/layers lotu (`salva-ballistic-flight`: ślad przerywany + wiodąca kreska), animacja przez `requestAnimationFrame` po interpolacji geodezyjnej; `store`: `flight`, `completeFlight`, `cancelFlight`, blokada `fire()` w trakcie lotu.

## [0.18.2] — 2026-12-18

### Zmieniono
- Ręczne wskazywanie pozycji (mock GPS) — z panelu Ostrzał („Ustaw ręcznie na mapie (mock GPS)”) oraz z opcji deweloperskich — używa teraz tego samego **celownika ekranowego** co oznaczanie celu: tryb `center`, przesuwanie mapy pod celownikiem, zatwierdzenie „Zatwierdź” lub „Anuluj” w pasku wskazywania (`PickBanner`). Po zakończeniu wraca zawieszony trwały celownik Ostrzału (jeśli tryb był aktywny), z nową pozycją i walidacją zasięgu.
- Zaktualizowane podpowiedzi: „Przesuń mapę, aby ustawić stanowisko w celowniku” (Ostrzał) i „Przesuń mapę, aby ustawić ręczną lokalizację w celowniku” (Deweloperskie).

## [0.18.1] — 2026-12-18

### Poprawiono
- Ręczne ustawianie pozycji (mock GPS) w trakcie trybu Ostrzał nie zabiera już celownika: runtime mapy zawiesza trwały pick (np. `ballistic`) na czas picka tymczasowego i automatycznie go przywraca po wskazaniu mapy lub anulowaniu. Celownik wraca od razu z nową pozycją i poprawną walidacją zasięgu; panelowe „Wskaż cel na mapie” znowu działa.

### Zmieniono
- Przycisk zwijania szuflady (w obu wariantach nagłówka): zamiast X jest ikona strzałki w lewo (`ArrowLeft`) z opisem „Zwiń”.
- Przyciski trybu Ostrzał na mapie: „Oznacz” i „Ognia” ułożone jeden pod drugim, bez napisów — tylko ikony (celownik `Crosshair` oraz `Bomb` jako symbol strzału/munizji); pełne nazwy zostały w `title`/`aria-label`. Usunięto nieużywane klucze i18n `ballistic.mapMark` / `ballistic.mapFire`.

## [0.18.0] — 2026-12-18

### Dodano
- **Tryb Ostrzał** jako osobny stan (`src/lib/contracts/fireMode.ts`), niezależny od otwartej szuflady (`src/lib/contracts/shell.ts`):
  - wejście ikoną Ostrzał w pasku bocznym od razu włącza celownik w środku mapy (trwałe wskazywanie `center`, bez banera „Zatwierdź/Anuluj”),
  - szufladę Ostrzału można zwinąć X-em w jej nagłówku bez wychodzenia z trybu; ponowne otwarcie panelu Ostrzału nie wyłącza trybu,
  - wyjście z trybu: ponowne kliknięcie ikony Ostrzał w pasku (przy otwartym panelu Ostrzału) albo przycisk X **„Wyjdź z trybu ostrzału”** na mapie; wejście w inny moduł z paska nie wyłącza trybu (ikona Ostrzał pozostaje aktywna),
  - nowe pole manifestu `MapControls` — sterowanie modułu rysowane na mapie.
- Przyciski trybu Ostrzał na mapie (prawy górny róg): X „Wyjdź z trybu ostrzału” oraz prostokątne **„Oznacz”** (zatwierdza środek celownika jako obszar celu; poza zasięgiem odrzucone z mignięciem) i **„Ognia”** (oddaje strzał, aktywny przy celu, pozycji i zasięgu).
- Panel boczny Ostrzału zachowuje wszystkie dotychczasowe opcje; „Wskaż cel na mapie” w panelu działa jak „Oznacz” (zatwierdza środek celownika), a „Ostrzał” jak dotychczas.

### Zmieniono
- Runtime wskazywania: `PickMeta.stayActive` (tryb trwały — celownik zostaje po zatwierdzeniu) i `PickMeta.showBanner` (ukrycie PickBanner); `confirmActivePick()` w trybie trwałym nie zamyka wskazywania.
- `BallisticOverlay`/`store`: usunięto `pickMode` i `mapActive`; rysunki (obszar celu, salwa) i celownik zależą od trybu Ostrzał, pierścień zasięgu od trybu lub przełącznika stałej widoczności; wyjście z trybu czyści rysunki i ukrywa starą salwę.
- Naprawiono układ HUD/etykiet w nietestowanych wcześniej szerokościach okna; zaktualizowano `PLAN.md`, `README.md`.

## [0.17.0] — 2026-12-18

### Dodano
- Ustawienia → Ogólne: przełącznik **„Stała widoczność zasięgu rażenia”** (domyślnie włączony, zapis lokalny w `salva.appearance.v1`). Gdy włączony, pierścień zasięgu jest widoczny **stale na mapie**, gdy istnieje pozycja własna (GPS lub mock) i wybrany środek ogniowy — także poza trybem celowania i poza otwartym modułem Ostrzał. Po wyłączeniu pierścień pokazuje się tylko w trybie celowania.
- Nowy układ shella: **pasek boczny | szuflada | obszar mapy** jako kolumny flex. Szuflada nie nakłada się już na mapę, tylko zwęża obszar mapy (340 px dla modułów, 560 px dla Ustawień; na wąskich ekranach zostawia min. 64 px paska mapy — szerokość `min(340px/560px, calc(100vw - 118px))`). Mapa reaguje na zmianę rozmiaru przez `ResizeObserver` i `map.resize()`.

### Zmieniono
- Wszystkie nakładki przypięte do mapy liczą pozycje względem kontenera mapy, a nie całego okna: celownik (dokładnie w środku obszaru mapy, pomiar przez `ResizeObserver`), HUD (lewy górny róg mapy), baner wskazywania, menu kontekstowe (pokrywa tylko obszar mapy, prawy klik względem canvasa, podgląd z opcji deweloperskich na środku mapy), etykiety siatek (lewe etykiety 4 px od krawędzi mapy).
- `useAppearanceStore`: pole `rangeRingAlwaysVisible` + `setRangeRingAlwaysVisible`, zapis obu preferencji wyglądu razem.
- `BallisticOverlay`: pierścień zasięgu rysowany, gdy `position && (rangeRingAlwaysVisible || (mapActive && pickMode))`; obszar celu i rysunek salwy nadal tylko przy otwartym module Ostrzał.

## [0.16.0] — 2026-12-18

### Dodano
- Sygnalizacja wyjścia poza obszar zasięgu w trybie celowania (`center`):
  - kontrakt mapy `PickMeta.validateCenter` + stan `activePickValid` / `activePickRejectTick`; walidacja liczona na bieżąco względem pozycji własnej (GPS lub mock) i profilu aktywnego środka ogniowego,
  - poza pierścieniem zasięgu (za blisko lub za daleko) cały celownik zmienia kolor na czerwony (`#f87171`), a obok krzyżyka pojawia się czerwony trójkąt z wykrzyknikiem „!”,
  - próba zatwierdzenia celu poza zasięgiem jest odrzucana: cel pozostaje niezmieniony, tryb celowania trwa, a celownik krótko mignie (animacja `salva-crosshair-reject`); po powrocie w zasięg wraca wybrany kolor i zatwierdzenie działa,
  - bez pozycji własnej walidacja nie blokuje wskazania (nie da się wtedy oddać strzału).

## [0.15.0] — 2026-12-18

### Dodano
- Panel Ostrzał → „Stanowisko (GPS)”: przy braku pozycji GPS oprócz komunikatu pojawia się przycisk **„Ustaw ręcznie na mapie (mock GPS)”** — dotknięcie mapy ustawia stanowisko ręcznie (ten sam mechanizm co w opcjach deweloperskich), działa bez internetu i bez działającego GPS; „Anuluj” nic nie zmienia.
- Wspólny helper `src/lib/location/mockPick.ts` (`startMockLocationPick`) używany zarówno przez opcje deweloperskie, jak i przez panel Ostrzał.

## [0.14.3] — 2026-12-18

### Poprawiono
- Rysunki modułu Ostrzał (obszar celu, pierścień zasięgu, linia strzału i punkt trafienia) są widoczne na mapie **tylko, gdy moduł Ostrzał jest otwarty**. Wyjście z modułu (przełączenie na inny moduł, zamknięcie szuflady, zmiana/wyłączenie lokalizacji) czyści mapę z tych elementów.
- Rysunek ostatniej salwy nie jest już odtwarzany po ponownym wejściu do Ostrzału ani po odświeżeniu — historia salw zostaje w panelu, a nowy rysunek pojawia się dopiero po kolejnym ostrzale. Obszar celu (jeśli zapisany) wraca po ponownym otwarciu modułu.

## [0.14.2] — 2026-12-18

### Zmieniono
- Pierścień zasięgu: przyciemnienie wnętrza pierścienia zmniejszone do **1%** (`fill-opacity: 0.01`).

## [0.14.1] — 2026-12-18

### Zmieniono
- Pierścień zasięgu: przyciemnienie wnętrza pierścienia zmniejszone z 22% do **5%** (`fill-opacity: 0.05`), żeby był prawie niewidoczny względem reszty mapy.

## [0.14.0] — 2026-12-18

### Dodano
- **Pierścień zasięgu w trybie celowania** (nakładka modułu ostrzału): wokół pozycji własnej rysowane są dwa okręgi wyznaczone przez profil wybranego środka ogniowego (promień wewnętrzny = zasięg minimalny, zewnętrzny = maksymalny) — dwie ciemne linie (`#000000`) oraz półprzezroczyste wypełnienie samego pierścienia (`#0a0a0a`, 22%), bez wypełniania środka poniżej minimalnego zasięgu.
- Centrum pierścienia pochodzi z kontraktu lokalizacji (`useLocationStore.position`): działa zarówno dla GPS, jak i dla ręcznej lokalizacji (mock GPS) — również gdy GPS jest wyłączony lub zwraca błąd. Pierścień aktualizuje się na żywo przy zmianie pozycji i środka ogniowego (moździerz 100 m–7 km, artyleria 1–24 km, rakiety 3–40 km), a poza trybem celowania znika.

### Zmieniono
- Nasłuch GPS przeniesiony z modułu lokalizacji do neutralnego bootstrapu `src/lib/location/gpsWatch.ts` uruchamianego w shellu (`App`); moduł lokalizacji odpowiada już tylko za panel i znacznik na mapie, więc jego wyłączenie nie zatrzymuje pobierania pozycji GPS, a mock GPS działa niezależnie od GPS i modułu lokalizacji.

## [0.13.0] — 2026-12-18

### Dodano
- Model środków wsparcia ogniowego w module ostrzału (`src/modules/ballistic/fireSupport.ts`): profile **Moździerz** (100 m – 7 km, optymalny 2 km), **Artyleria klasyczna** (1 km – 24 km, optymalny 15 km), **Artyleria rakietowa** (3 km – 40 km, optymalny 20 km) z funkcjami `getFireSupportProfile`, `classifyRange`, `isInRange` (wartości robocze, konfigurowalne w jednym miejscu).
- Przełącznik rodzaju wsparcia ogniowego (3 przyciski: Moździerz / Artyleria klasyczna / Artyleria rakietowa) na samym górze panelu Ostrzał, zaraz pod nagłówkiem; domyślnie moździerz, wybór zapisywany lokalnie w `salva.ballistic.v1`.
- Linia zasięgu pod przełącznikiem (min – max · optymalny) oraz odczyt „Odległość do celu” w sekcji celu.

### Zmieniono
- Ostrzał jest blokowany, gdy cel (środek obszaru) jest poza zasięgiem wybranego środka: przycisk nieaktywny, komunikat „za blisko” / „za daleko”; `fire()` dodatkowo waliduje zasięg. Salwy zapisują użyty środek ogniowy (`fireSupport`).

## [0.12.0] — 2026-12-18

### Dodano
- Nowa kategoria Ustawień **„Wygląd”** (ikona palety); pierwszą pozycją jest **„Celownik”**: podgląd kształtu celownika w skali 1:1 (krzyżyk 45 × 45 px, ramiona 5 px, pusty kwadracik 5 × 5 px, włosowe linie wiodące) w wybranym kolorze oraz wybór koloru: czarny (domyślny), czerwony, zielony, biały.
- Kontrakt wyglądu `src/lib/contracts/appearance.ts` (`useAppearanceStore`, `CROSSHAIR_COLOR_ORDER`, `CROSSHAIR_COLOR_HEX`) z zapisem lokalnym `salva.appearance.v1`.
- Celownik wskazywania (`CenterPickCrosshair`) pobiera kolor z kontraktu wyglądu (wszystkie linie i ramiona w wybranym kolorze); domyślnie czarny.

## [0.11.6] — 2026-12-18

### Zmieniono
- Celownik wskazywania (`CenterPickCrosshair`): geometria wyrównana do pełnych pikseli — krzyżyk 45 × 45 px (zamiast 44 × 44 px, bo przy 5-pikselowej luce dawało to ramiona po 19,5 px), ramiona 20 × 5 px, pusty kwadracik 5 × 5 px, linie wiodące 1 px z przerwą 5 px; pozycje liczone w całych pikselach na podstawie rozmiaru okna (aktualizowane przy resize), bez transformacji i połówek pikseli.

## [0.11.5] — 2026-12-18

### Zmieniono
- Celownik wskazywania (`CenterPickCrosshair`): całkowity rozmiar środkowego krzyżyka zwiększony do 44 × 44 px, grubość ramion do 5 px, pusty kwadracik w środku 5 × 5 px; linie wiodące nadal włosowe (1 px, czarne) z 5-pikselową przerwą w środku.

## [0.11.4] — 2026-12-18

### Zmieniono
- Celownik wskazywania (`CenterPickCrosshair`): ramiona środkowego krzyżyka pogrubione o 50% (2 px → 3 px, długość 32 px bez zmian), w środku pusty kwadracik 4 × 4 px; włosowe linie wiodące (1 px, czarne) dochodzą do krawędzi mapy z przerwą na środkowy kwadracik.

## [0.11.3] — 2026-12-18

### Zmieniono
- Celownik wskazywania środkiem widoku (`CenterPickCrosshair`): usunięto pierścień (kółko) i środkową kropkę; w środku jest teraz sam krzyżyk 32 × 32 px (wielkości dotychczasowego koła), a linie wiodące do krawędzi mapy są włosowe — czarne, 1 px. Kolor celownika można w przyszłości uczynić konfigurowalnym.

## [0.11.2] — 2026-12-18

### Poprawiono
- Tryb celowania (`center`): etykiety kwadratów/GZD siatki (np. `34U DV`) w promieniu 64 px od środka widoku są ukrywane, żeby nie zasłaniały celownika; etykiety krawędziowe i HUD pozostają widoczne, a po wyjściu z trybu celowania etykiety wracają.

## [0.11.1] — 2026-12-18

### Usunięto / posprzątano (po audycie kodu Explore)
- Usunięto martwy stan `lastTap` / `MapTap` / `setMapLastTap` z runtime mapy; kliknięcie mapy liczy wysokość i woła handler wskazywania tylko, gdy jakiś jest aktywny.
- Usunięto nieużywany eksport `kindLineWidth` z geometrii siatek (GridOverlay ma własną logikę grubości), nieużywane `closeContextMenu`, a także zbędne klucze i18n (`app.tagline`, `common.save/clear/remove/on/off`, `tools.needMap`, `settings.modules`, `settings.about`) i nieużywane pole manifestu `descriptionKey`.
- `ToolsPanel`: usunięto identyczne gałęzie ternary przy przycisku pomiaru; `BallisticPanel`: kolor WGS84 korzysta z tokenu `--accent-cyan`.
- `geojson`: `addMarker` generuje jedno ID znacznika zamiast dwóch.
- `grids`: po migracji preferencji v1 → v2 stary klucz `salva.grids.prefs.v1` jest usuwany z localStorage.
- Zaktualizowano `PLAN.md` (brak modułu `uplink`, tryb wskazywania `center`, pole `drawerLayout`, port `UplinkPort`, aktualne kategorie Ustawień i elementy shella).

## [0.11.0] — 2026-12-18

### Dodano
- **Ręczna lokalizacja testowa (mock GPS)** w Ustawieniach → Deweloperskie:
  - przełącznik „Ręczna lokalizacja (mock GPS)” — włączenie wchodzi w tryb wskazania na mapie (dotknięcie mapy ustawia stanowisko), wyłączenie czyści mock,
  - akcje „Wskaż na mapie” (ponowne wskazanie) i „Ustaw w środku mapy” (środek widoku + wysokość z DEM),
  - podgląd współrzędnych mocka (MGRS/WGS84) w liście opcji deweloperskich.
- Kontrakt lokalizacji (`src/lib/contracts/location.ts`): flaga `mock`, `setMockPosition(lat, lon, altitudeM?)`, `clearMockPosition()`; gdy mock jest aktywny, odczyty i błędy GPS z portu są ignorowane, a pozycja mocka trafia do znacznika na mapie, panelu Lokalizacja i modułu Ostrzał (stanowisko strzelającego).

### Zmieniono
- Panel Lokalizacja pokazuje ostrzeżenie „Ręczna lokalizacja (mock GPS) — ustawiona w opcjach deweloperskich.”, gdy pozycja pochodzi z mocka.
- Wyłączenie lokalizacji w panelu Lokalizacja czyści także mock; mock nie jest zapisywany między sesjami.

## [0.10.0] — 2026-12-18

### Dodano
- Nowy, modułowy tryb wskazywania na mapie **`center`** w kontrakcie mapy (`PickMeta.mode`: `'tap' | 'center'`, `activePickMode`, `confirmActivePick()`):
  - w trybie `center` w środku widoku pojawia się statyczny celownik (krzyż z liniami do krawędzi mapy i pierścieniem), mapę przesuwa się pod spodem, a wybór zatwierdza się przyciskiem „Zatwierdź” w pasku wskazywania; „Anuluj” cofa tryb,
  - dotknięcie mapy w trybie `center` nie wybiera punktu; dotychczasowe wskazywanie `tap` (pomiar, znaczniki) działa bez zmian.
- Moduł ostrzału używa trybu `center` przy „Wskaż cel na mapie”: cel trafia w środek widoku po przesunięciu mapy, a po zatwierdzeniu obszar celu i stanowisko są dopasowywane w widoku.

### Zmieniono
- `PickBanner` pokazuje przycisk „Zatwierdź” tylko w trybie `center`; nowy komponent shella `CenterPickCrosshair` renderuje celownik; nowy klucz i18n `pick.confirm`, zaktualizowane teksty wskazywania celu w module ostrzału.

## [0.9.0] — 2026-12-18

### Zmieniono
- Moduł **Wysyłka (GET)** przeniesiony z lewego paska modułów do Ustawień jako nowa boczna zakładka **„Wysyłka”** (ikona samolocika, obok Siatki / Ogólne / Deweloperskie).
- Ekran wysyłki przerobiony na płaską listę wierszy oddzielonych pojedynczą linią (pola endpointu i nagłówka, zapis, dziennik wysyłek bez kart); układ i logika zapisu pozostały bez zmian.
- Usunięto moduł `src/modules/uplink/` z rejestru; kontrakt `src/lib/contracts/uplink.ts` i port `UplinkPort` bez zmian.
- Lewy pasek ma teraz 5 slotów: `S01` ballistic, `S02` location, `S03` tools, `S04` draw, `S05` settings.

## [0.8.2] — 2026-12-18

### Zmieniono
- Ustawienia → Siatki: małe etykiety po lewej w wierszach „Kolor” (kolor podświetlenia siatki) i „Jasność” (jasność podświetlenia); etykiety dostępnościowe grup rozszerzone do „Kolor podświetlenia” i „Jasność podświetlenia”.

## [0.8.1] — 2026-12-18

### Zmieniono
- Panel Ustawień ujednolicony do płaskiej listy: usunięto karty (`CategoryCard`) i zbędne obramowania wokół opcji we wszystkich kategoriach (Siatki, Ogólne, Deweloperskie); wiersze oddziela pojedyncza linia (`divide-y`).
- Siatki: przyciski wyboru siatki, koloru i jasności bez ramek — zaznaczenie przez wypełnienie (siatka/jasność) lub pierścień wokół próbki koloru; grupy oddzielone liniami.
- Ogólne: wiersze odczytu i opis aplikacji jako jedna lista oddzielona liniami.
- Deweloperskie: przełączniki i „Pokaż podgląd menu” jako wiersze jednej listy (bez kart), podpowiedź pod listą.
- Zasada zapisana w `AGENTS.md` (sekcja Konwencje), żeby panel opcji zawsze był płaską listą bez kart.

## [0.8.0] — 2026-12-18

### Dodano
- **Menu kontekstowe pod prawym przyciskiem myszy** — kliknięcie prawym przyciskiem na mapie lub na obiekcie mapowym (znaczniki, cel, trafienia, pomiary — wszystkie są w canvasie mapy) otwiera pierścieniowe menu w miejscu kliknięcia, dociągnięte do krawędzi ekranu; menu pokazuje współrzędne kliknięcia w podpowiedzi.
- Zamykanie menu: X w środku, kliknięcie tła, Esc lub ponowny prawy przycisk.

### Zmieniono
- Menu kontekstowe ma wyłącznie kształt **wycinków koła** — usunięto tryb kół i heksagonów wraz z przełącznikiem kształtu, kodami SVG heksagonów, promieniami, prowadnicami i powiązanymi stylami oraz kluczami i18n.
- Opcje deweloperskie: przełącznik „Numery slotów paska bocznego” (S01..SNN) oraz nowy „Numery slotów menu kontekstowego” (W1·x / W2·x.y w menu); zamiast przełącznika podglądu jest przycisk „Pokaż podgląd menu” otwierający menu na środku ekranu z wymuszonymi indeksami slotów.
- Menu kontekstowe przeniesione z modułu `dev` do wspólnego shella: `src/components/RadialContextMenu.tsx` + kontrakt `src/lib/contracts/contextMenu.ts`; usunięto moduł `src/modules/dev/` i pole manifestu `RootOverlay`.

## [0.7.0] — 2026-12-18

### Dodano
- Kategoria **Deweloperskie** w Ustawieniach (wzorem opcji deweloperskich Horyzontu z menu Sys):
  - przełącznik „Numery slotów paska bocznego” — pokazuje kody `S01..SNN` przy ikonach lewego paska modułów (kolejność w rejestrze),
  - przełącznik „Podgląd menu kontekstowego” — wyświetla na mapie pierścieniowe menu podglądowe ze slotami `W1·x` (kategorie) i `W2·x.y` (opcje),
  - wybór kształtu menu pierścieniowego: **Koła / Heksagon / Wycinki** (domyślnie wycinki koła).
- Moduł `src/modules/dev/` z podglądem menu pierścieniowego wzorowanym na `MobileRadialContextMenu` z Horyzontu: 6 kategorii × 4 opcje w kolorach kategorii, aktywna ścieżka w górnym pasku, wycinki łukowe / heksagony / koła z promieniami, podświetlenie ścieżki, przycisk zamknięcia w środku, zamykanie klawiszem Esc i kliknięciem tła; wybór opcji pokazuje lokalny komunikat (bez akcji na mapie).
- Nowe pole manifestu modułu `RootOverlay` (nakładka renderowana nad szufladą, pod lewym paskiem) oraz wspólny kontrakt `src/lib/contracts/dev.ts` (stan ulotny, niezapisywany).

### Zmieniono
- `LeftRail` przyjmuje `showSlotIndices` i oznacza przyciski atrybutami `data-rail-slot`.
- `CHANGELOG.md`, `README.md`, `package.json` zsynchronizowane z wersją `0.7.0`.

## [0.6.1] — 2026-12-18

### Zmieniono
- Odznaczenie przycisku góry (wyjście z przechylonego widoku 3D) automatycznie przełącza mapę na płaski widok 2D: wyłącza teren i zeruje przechył oraz obrót.
- Przełącznik 2D/3D nadal działa w przechylonym widoku 3D — pozwala od razu przejść do płaskiego 2D. Widok domyślny pozostaje 3D.

## [0.6.0] — 2026-12-18

### Dodano
- Przełącznik widoku **2D / 3D** w miejsce przycisku „Północ / płasko” (ikona kursora) w prawym dolnym rogu mapy:
  - **3D** (domyślnie) — teren Terrarium włączony, siatki i etykiety układają się po rzeźbie terenu; przycisk góry nadal przechyla kamerę (pitch 62°, bearing -20°), a ponowne kliknięcie wraca do widoku z góry nad terenem.
  - **2D** — teren wyłączony, kamera ustawiona prosto z góry i na północ; siatki i etykiety są proste, nieodkształcone.
- Przejście z płaskiego 2D przyciskiem góry automatycznie włącza widok 3D (teren) i przechyla kamerę; przejście do 2D z przechylonego 3D zeruje przechył i obrót.

### Zmieniono
- Moduł `map-core`: stan widoku (`terrainOn`, `tilted`) i sterowanie terenem przez `setTerrain`; nakładka siatek odświeża etykiety także po zdarzeniu `terrain`.
- i18n: klucze `map.resetNorth` zastąpione opisami przełącznika 2D/3D (`map.switchTo2d`, `map.switchTo3d`, `map.mode2dShort`, `map.mode3dShort`).

## [0.5.0] — 2026-12-18

### Dodano
- Etykiety siatek współrzędnych na mapie, wzorowane na Horyzoncie: każda linia ma etykietę na krawędzi ekranu (góra/dół dla linii wschodzących i południków, lewo/prawo dla linii północnych i równoleżników).
- MGRS: etykiety krawędziowe z cyframi w obrębie kwadratu 100 km (np. `93`, `94`), etykiety GZD (`34U`) oraz kwadratów 100 km (`34U DV`) przy zoomie taktycznym; linie stref GZD i linie główne wyróżnione grubością.
- UTM: etykiety easting/northing w pełnych metrach (np. `494000`, `5478000`) oraz etykieta strefy (`34N`).
- WGS84: etykiety stopni z półkulami (np. `20.92°E`, `49.44°N`) na wszystkich krawędziach.
- Etykiety dziedziczą kolor podświetlenia siatki i skalę jasności; dla koloru neutralnego używają głównego koloru tekstu.

### Zmieniono
- Moduł siatek (`src/modules/grids/`): zastąpiono uproszczoną siatkę własnymi portami budowania widoku siatek MGRS/UTM/WGS84 z referencyjnego Horyzontu (geometria ekranowa, strefy GZD/UTM, dobór kroku od zoomu), bez importu kodu z Horyzontu.
- Wszystkie linie siatek pozostają ciągłe (bez przerywanych obwódek).

## [0.4.0] — 2026-12-18

### Zmieniono
- Ustawienia → Siatki: usunięto nagłówki sekcji i zbędne podziały w prawej kolumnie — kategorię opisuje lewa kolumna nawigacji.
- Wybór siatki to jeden rząd trzech przycisków (MGRS / UTM / WGS84); na raz rysowana i pokazywana w HUD jest tylko jedna siatka.
- Wszystkie siatki rysowane są linią ciągłą (usunięto przerywaną obwódkę MGRS).
- Kolor podświetlenia i jasność (25/50/75/100%) pozostały jako proste rzędy przycisków; przy automatycznym kontraście pod jasnością nadal widać przeliczenie (np. `100% → 75%`).
- Ustawienia → Ogólne: usunięto nagłówki sekcji, treść to dwa zwarte karty.

### Zmieniono technicznie
- Kontrakt siatek (`src/lib/contracts/grids.ts`): `enabled` zastąpione pojedynczym `system`, migracja starych preferencji v1 → v2 (pierwsza włączona siatka).
- Automatyczny kontrast pozostaje w kontrakcie i logice jasności z myślą o przyszłej jasnej mapie (wariant kolorów), ale nie ma go już w UI, bo aplikacja ma tylko ciemny motyw mapy.

## [0.3.0] — 2026-12-18

### Dodano
- Dwukolumnowy układ szuflady Ustawień (nawigacja kategorii po lewej, treść kategorii po prawej) wzorowany na menu „Opcje aplikacji” Horyzontu; nowe pole manifestu `drawerLayout: 'two-column'`.
- Wspólny kontrakt preferencji siatek (`src/lib/contracts/grids.ts`) ze store'em i zapisem lokalnym.
- Kategoria Ustawień „Siatki”: niezależne włączanie/wyłączanie siatek MGRS, UTM i WGS84, automatyczny kontrast, kolor podświetlenia (neutralny, jasny teal, jasna zieleń, pomarańcz) oraz jasność (25/50/75/100%).
- Kategoria Ustawień „Ogólne”: wersja aplikacji, język, motyw i informacje o aplikacji.

### Zmieniono
- Nakładka siatek i HUD współdzielą preferencje z kontraktu: ukrywają wyłączone siatki, stosują wybrany kolor i jasność (z automatycznym kontrastem dla ciemnej mapy) oraz zapisują ustawienia między sesjami.

## [0.2.0] — 2026-12-18

### Dodano
- Szkielet PWA (Vite + React + TypeScript + Tailwind v4 + MapLibre GL + Zustand + vite-plugin-pwa) z ikonami, manifestem i service workerem.
- Mobilny shell: ciemny motyw, lewy pasek modułów, szuflada paneli i pasek wskazywania mapy.
- System i18n z polskim słownikiem gotowym pod kolejne języki.
- Moduł mapy: OSM raster, DEM Terrarium, hillshade, teren 3D, przechył i obrót dotykiem.
- Moduł siatek: automatyczne siatki MGRS, UTM i WGS84, HUD współrzędnych oraz wysokości.
- Moduł lokalizacji: pozycja GPS przez port platformy, znacznik i pierścień dokładności.
- Moduł narzędzi: pomiar odległości i azymutu (kątomierz), odczyt wysokości, znaczniki z etykietą.
- Moduł warstw GeoJSON: lokalny zapis, podgląd, usuwanie i eksport.
- Moduł ostrzału: obszar celu (zielone półprzezroczyste koło z przerywaną obwódką), regulacja promienia, losowanie punktu trafienia z wnętrza koła, linia strzału, odległość, azymut, przewyższenie i historia salw.
- Moduł wysyłki: konfiguracja endpointu i nagłówka autoryzacji, lokalny dziennik wysyłek oraz placeholder adaptera (protokół GET otwarty).
- Moduł ustawień: wersja z `CHANGELOG.md`, język, motyw i informacje o aplikacji.
- Porty platformy (storage, geolokalizacja, HTTP, zegar) oraz `UplinkPort` z adapterem-mockiem pod przyszłe opakowanie natywne i właściwy adapter GET.

### Zmieniono
- `PLAN.md`: zaktualizowano stan kamieni milowych oraz nazwy pól manifestu modułu.

## [0.1.0] — 2026-12-18

### Dodano
- Inicjalizacja repozytorium Salva.
- Dokumentacja zasad w `AGENTS.md` (modularność, wersjonowanie, przenośność natywna, gałęzie Git).
- Plan i specyfikacja prototypu w `PLAN.md`.
