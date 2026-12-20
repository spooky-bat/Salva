# Salva

Mobilny symulator komputera balistycznego do ćwiczeń MILSIM / ASG / LARP. Działa jako instalowalna PWA (ciemny motyw, interfejs po polsku).

## Co potrafi

- Shell mobilny: pasek boczny `54 px`, szuflada panelu i obszar mapy jako kolumny flex — **szuflada nie zasłania mapy**, tylko ją zwęża (`map.resize()`), zostawiając na telefonie wąski pasek mapy (min. 64 px). Nakładki (HUD, etykiety siatek, celownik, baner wskazywania, menu kontekstowe) liczą pozycje względem kontenera mapy.
- Mapa MapLibre: OSM, DEM Terrarium, hillshade, teren 3D (przechył i obrót dotykiem), samodzielna ikona celownika w lewym dolnym rogu centrująca widok na lokalizacji użytkownika (GPS lub mock GPS) oraz przełącznik widoku 2D/3D — w 2D siatki są płaskie i proste, w 3D układają się po rzeźbie terenu. Odznaczenie przycisku góry w widoku 3D automatycznie wraca do płaskiego 2D.
- Automatyczna siatka **MGRS / UTM / WGS84** (jedna aktywna na raz) z etykietami linii i kwadratów/GZD na mapie oraz HUD ze współrzędnymi i wysokością, a obok karty — prosty kompas (kursor północy obracający się z mapą); wybór siatki, koloru i jasności w Ustawieniach → Siatki.
- Lokalizacja GPS urządzenia (znacznik + pierścień dokładności): przycisk **GPS** (ikona satelity + napis, na dole mapy na prawo od celownika centrowania) włącza/wyłącza lokalizację i pokazuje status kolorem — czerwony (wyłączona/błąd), pomarańczowy (łączenie/słaba), zielony (dobra). Szuflada „Lokalizacja” została usunięta z paska bocznego.
- **Tryb oszczędny mapy (2D)** (Ustawienia → Ogólne, domyślnie wyłączony): wyłącza teren 3D, hillshade i DEM (kafle Terrarium nie są pobierane), blokuje przechył 3D i przełącznik 2D/3D oraz ogranicza `pixelRatio` mapy do `min(devicePixelRatio, 1.5)` — dla słabszych urządzeń i WebView. Przełączanie działa na żywo (bez restartu).
- **Splash screen** przy starcie (3 s, animacja rakiet SVG w białym kolorze + napis „Salva” w JetBrains Mono; font ładowany lokalnie z `public/fonts`); przełącznik w Ustawienia → Ogólne („Ekran startowy (splash)”, domyślnie włączony).
- Skala azymutu na górze pionowej linii celownika (Ustawienia → Ogólne, domyślnie włączona): cienka podziałka co 5° z etykietami co 10° w kolorze celownika, przesuwająca się przy obrocie mapy (2D i 3D).
- Celowanie 3D — kotwica w mojej pozycji (Ustawienia → Ogólne, domyślnie wyłączona): przy aktywnym celowniku środkowym i pozycji GPS/mock mapa jest zakotwiczona w punkcie lokalizacji (dolna część pionowej osi celownika przechodzi przez lokalizację, 20% wysokości mapy pod środkiem); można obracać, przechylać i zoomować: prawy przycisk myszy obraca i przechyla kamerę, lewy przycisk przeciąga mapę w naszą stronę wzdłuż pionowej osi (pion) lub obraca ją (poziom), bez zmiany pitchu.
- Narzędzia (moduł **wyłączony z menu** — `rail: false`, kod został): pomiar odległości i azymutu, odczyty wysokości, znaczniki z etykietą.
- Warstwy GeoJSON (moduł **wyłączony z menu** — `rail: false`, kod został): zapis lokalny, podgląd, usuwanie, eksport pliku `.geojson`.
- **Ustawienia → Moduły** (ikona wtyczki): lista modułów wyłączonych z paska bocznego (Narzędzia, Warstwy GeoJSON) z opisami i badge „Wyłączony”.
- Obszar celu: zielone półprzezroczyste koło z przerywaną obwódką; jego promień to **rozrzut** rosnący liniowo z odległością od stanowiska (odległość × średni rozrzut środka ogniowego: moździerz 3,5%, artyleria klasyczna 2,5%, artyleria rakietowa 2,0%). Od stanowiska do krawędzi obszaru na celu biegną dwie zielone linie stożka rozrzutu. W tym obszarze losowany jest punkt trafienia — bliższy cel to mniejszy obszar i większa szansa trafienia blisko punktu celowania. Wskazywanie celu odbywa się przez przesuwanie mapy pod statycznym celownikiem w środku widoku (linie do krawędzi mapy) i zatwierdzenie przyciskiem „Zatwierdź”; pomiar i znaczniki nadal wybiera się dotknięciem mapy.
- **Menu Ostrzału (2 kolumny jak Ustawienia)**: pierwsza kolumna to kategorie — środki ogniowe (Moździerz, Artyleria klasyczna, Artyleria rakietowa, Rakietowa manewrująca) oraz Historia salw; druga kolumna z zawartością pojawia się dopiero po wybraniu kategorii. Kategoria środka ogniowego ustawia go i pokazuje jego parametry (zasięgi, rozrzut, czas lotu, ROF, jednostka ognia, maks. amunicja); Historia salw pokazuje ostatni wynik (gdy nie jest nakładką na mapie) i listę salw. Menu nie dubluje kontrolek z mapy — celowanie, stanowisko (GPS/ręczne) i strzał są wyłącznie na mapie. Gdy brak pozycji GPS, podpowiedź „Brak pozycji GPS — włącz lokalizację.” wyświetla się na mapie pod lewą linią wiodącą celownika (jak podpowiedzi wskazywania).
- „Ostrzał”: tryb Ostrzał jest **domyślny po uruchomieniu aplikacji** — celownik i przyciski mapy są widoczne od startu; wyjście tylko przyciskiem X „Wyjdź z trybu ostrzału” na mapie (ikona Ostrzał w pasku tylko otwiera/zwija panel, a po wyjściu X-em włącza tryb ponownie). Na mapie (prawy górny róg) są ikonowe przyciski „Oznacz” (celownik) i „Ostrzał” (bomba). Z włączoną **animacją toru pocisku** (Ustawienia → Ogólne, domyślnie włączona) po strzale punkt trafienia jest losowany od razu, ale ukryty; po wirtualnym torze biegnie długa kreska zostawiająca przerywany ślad z odliczaniem do uderzenia, a nad osią strzału widoczna jest półprzezroczysta pionowa zasłona z animowaną parabolą lotu (iluzja wizualna, nie balistyka; działa też w widoku 3D), a wynik, historia i wysyłka pojawiają się w chwili trafienia. Przy wyłączonej animacji linia i punkt trafienia pojawiają się od razu. Losuje punkt trafienia wewnątrz koła, rysuje linię od pozycji GPS i liczy odległość, azymut oraz przewyższenie. Czas lotu pocisku zależy od odległości i środka ogniowego (rośnie degresywnie w ramach zasięgu: moździerz 1,2–7 s, artyleria 1,5–8 s, rakietowa 1–5 s); kształt łuku na zasłonie 3D zależy od środka ogniowego — moździerz i artyleria mają zwykłą parabolę, artyleria rakietowa spłaszczoną (stromy wzlot, wypłaszczenie w locie, stromy atak na cel). Bez fizyki toru. W menu Ostrzału środki ogniowe (moździerz / artyleria klasyczna / artyleria rakietowa / rakietowa manewrująca) są kategoriami z własnymi limitami zasięgu; rakietowa manewrująca leci falistą trasą w poziomie (2–3 zakręty, zasięg 3–60 km) — ostrzał poza zasięgiem jest zablokowany. W trybie Ostrzał wokół pozycji własnej (GPS lub mock) rysowany jest pierścień zasięgu; poza pierścieniem celownik zmienia się na czerwony z trójkątem „!”, a zatwierdzenie celu poza zasięgiem jest odrzucane. Rysunki obszaru celu i ostatniej salwy są widoczne tylko w trybie Ostrzał — wyjście z trybu czyści mapę. Gdy nie ma pozycji GPS, w sekcji „Stanowisko (GPS)” można ręcznie ustawić stanowisko na mapie (mock GPS, również celownikiem środkowym).
- Wysyłka (Ustawienia → Wysyłka): konfiguracja endpointu GET `/salva-hit`, **Operation ID (`opID`)** i identyfikatora zgłoszenia (`id`, np. `salva-trafienie`) oraz dziennik wysyłek. Po uderzeniu pocisku (końcu animacji lub od razu przy wyłączonej animacji) Salva wysyła `GET <endpoint>?opID=<opID>&id=<id>&lat=<lat>&lon=<lon>&hit_radius=<m>&time=<epoch s>` do **Salva Hit Relay** (`salva-hit-relay/`), który przekazuje trafienie odbiornikom zarejestrowanym przez WebSocket na ten sam `opID`. `hit_radius` to promień obszaru uderzenia/rozrzutu w metrach. Odpowiedź serwera (`ok` + `delivered` / `ignored`) jest pokazywana w dzienniku.
- **Ostatni ostrzał jako pływające okno na mapie** (Ustawienia → Ogólne, domyślnie włączone): nakładka po lewej stronie mapy stylizowana jak karta współrzędnych (`font-mono`, półprzezroczyste tło), z przyciskiem X (44×44 px) — po zamknięciu na dole paska bocznego pojawia się ikona przywracająca nakładkę; nowa salwa pokazuje ją ponownie. Gdy opcja wyłączona, wynik jest płaską listą odczytu w panelu Ostrzał (bez karty).
- **Rejestr trafień** (osobna szuflada, moduł `hits` na pasku bocznym): tabela trafień przyjętych przez serwer (czas, punkt lat/lon, promień, delivered, hitId, potwierdzenia `hit_ack`) z licznikiem w płaskim nagłówku, do 100 ostatnich wpisów dziennika. Tabela i komunikat pustej listy leżą bezpośrednio na tle szuflady (bez zewnętrznej karty). W panelu Ostrzał pozostają liczniki „Trafienia potwierdzone: X / Y” i „Potwierdzenia odbioru: N” (Salva po trafieniu nasłuchuje `hit_ack` przez 150 s jako `observer` WS).
- **Minimalistyczne szuflady**: treść paneli (Ostrzał, Rejestr trafień, Ustawienia) leży bezpośrednio na tle szuflady, bez zbędnych kart i obramowań; większa typografia odczytów (`ReadoutRow` 12 px, `Notice` 12 px). `SectionCard` (`rounded-[8px] border border-subtle bg-surface-elevated p-3`) zostaje w `src/components/ui.tsx` jako wydzielony, opcjonalny komponent karty do użycia punktowego (np. pojedyncza salwa w historii salw jest osobną, zaokrągloną kartą na płaskiej liście).
- Generator kodów QR (Ustawienia → Kod QR): konfiguracja Salva RX w formacie JSON wg `FORMATY_QR.md` (`serverUrl` wss://, `opID`, opcjonalnie `receiverId` i `label`); walidacja pól, podgląd kodu QR (korekcja M, margines 4 moduły) i payloadu; `serverUrl`/`opID` wstępnie brane z Ustawień → Wysyłka.
- Opcje wyglądu (Ustawienia → Wygląd): na górze kafelki **stylu renderowania mapy** — Ciemny (domyślny, pierwotny wygląd) i Jasny (zmieniają odbarwienie, jasność i kontrast podkładu OSM oraz tło mapy; działają na żywo; na jasnej mapie parabola 3D lotu i linia po uderzeniu są czarne, na ciemnej białe); poniżej podgląd kształtu celownika i wybór jego koloru (czarny, zielony, biały — czerwień jest zarezerwowana wyłącznie dla celownika zablokowanego poza zasięgiem); kolor jest zapisywany lokalnie i obowiązuje w trybie wskazywania celu. Płaska linia wiodąca i przerywany ślad rysowane po mapie w czasie animacji lotu są zawsze **szare** (`#8c8c8c`) w obu stylach mapy; animowana parabola na warstwie 3D jest biała (ciemna mapa) lub czarna (jasna mapa). Przełącznik „Zaciemnienie poza pierścieniem” (domyślnie wyłączony) z suwakiem siły 5–50% (krok 5%, domyślnie 5%) przygasza mapę poza pierścieniem zasięgu.
- Opcje deweloperskie (Ustawienia → Deweloperskie): numery slotów lewego paska (`S01..SNN`), numery slotów menu kontekstowego (`W1`/`W2`), **przełącznik „Menu kontekstowe v2 (płaskie)”** (wyłączony: menu pierścieniowe v1; włączony: eksperymentalne płaskie kafelki 2×2 z numerami 1–4 + pionowa kolumna pomocnicza 44×44 z numerami 1–4, bez zaokrągleń i cieni, jeden akcent `--status-clear`, podgląd na środku ekranu), **tymczasowa opcja „Ukryj strefę ostrzału (nie licz celu)”** (chowa obszar celu i blokuje strzał do czasu wyłączenia; zapamiętany cel wraca) oraz **„Ręczna lokalizacja (mock GPS)”** — pokazuje/ukrywa przycisk ręcznego ustawienia pozycji na mapie (obok GPS); samo ustawianie pozycji odbywa się tym przyciskiem na mapie (mock GPS, nadpisuje GPS).
- Menu kontekstowe (prawy przycisk myszy na mapie lub obiekcie mapowym): dwupierścieniowe menu w kształcie wycinków koła — 6 kategorii i po 4 opcje, wybór opcji pokazuje lokalny komunikat (akcje do podpięcia później).

Wszystkie dane zostają na urządzeniu (localStorage). Brak chmury i synchronizacji.

## Ekran celowania — opis UI

- **Celownik (środek mapy):** krzyżyk 45×45 px z włosowymi liniami wiodącymi do krawędzi mapy w poziomie i w pionie. Kolor wg Ustawień → Wygląd (czarny/zielony/biały); poza zasięgiem celu zmienia się na **czerwony** z trójkątem „!”. Nad pionową linią — skala azymutu (Ustawienia → Ogólne). Po lewej stronie mapy, pod linią poziomą, w trybie wskazywania środkiem wyświetla się karta podpowiedzi w stylu karty współrzędnych (tekst można zaznaczyć).
- **Prawy górny róg mapy:** „Wyjdź z trybu ostrzału” (X) oraz okrągły-przycisk ikonowy **„Wskaż cel na mapie”** (`celownik`) — gdy można wyznaczyć cel (trwa wskazywanie i obszar jest ważny), ma **ciemną ramkę i ikonę w kolorze ciemnozielonym** (`#22c55e`); gdy celu nie można wyznaczyć (np. poza zasięgiem — celownik czerwony), jest wyłączony i przygaszony.
- **Prawa krawędź, środek wysokości ekranu (na linii wiodącej celownika, 12 px od krawędzi):** przycisk **„Ostrzał”** z animowaną ikoną rakiety. Gdy system jest gotowy do strzału (wybrany obszar celu + stanowisko + cel w zasięgu), przycisk ma **ciemne tło i czerwoną ramkę/ikonę** (`#f87171`, bez poświaty). Po strzale — jeśli w Ustawieniach → Ogólne włączono **„Szybkie strzały (wiele pocisków w locie)”** (domyślnie wyłączone) — można strzelać kolejne pociski, nawet gdy poprzednie są jeszcze w locie (maks. 4 naraz; każdy ma własny ślad, łuk i uderzenie). Zawsze obowiązuje **przerwa min. 1,5 s między strzałami** (ochrona serwera przed spamem — maks. ~40 strzałów/min, serwer ma limit 60/min); bez trybu szybkich strzałów przycisk jest zablokowany do uderzenia pocisku. Podczas lotu rakieta **pulsuje**, a po jej lewej stronie (na linii celownika) pojawia się **licznik odliczania do najbliższego uderzenia** w stylu etykiet skali azymutu: białe cyfry `font-mono`, ciemne tło, format `0,00 s` (powiększony o 50%).
- **Dolny pasek mapy:** po lewej ikona celownika centrowania widoku na lokalizacji, na prawo od niej przycisk **GPS** (ikona satelity + napis; kolor statusu: czerwony = wyłączona/błąd, pomarańczowy = łączenie/słaba, zielony = dobra) oraz przycisk **ręcznego ustawienia pozycji** (strzałka w dół w poziomą linię, 44×44 px) — działa też przy aktywnej pozycji GPS i pozwala ją nadpisać. W lewym dolnym rogu mapy ikona celownika centrowania widoku na pozycji.
- **Prawy dolny róg mapy:** przyciski wyglądu mapy — przechył 3D (góra) i przełącznik 2D/3D (`2D`/`3D`).
- **Tryb wskazywania (wskaż cel / ręczna pozycja):** przycisk **„Zatwierdź”** jest wyśrodkowany na pionowej linii wiodącej celownika (przy dole mapy, styl ciemny z obramowaniem), a „Anuluj” obok po prawej; podpowiedź jest wyświetlana pod lewą linią wiodącą celownika (karta jak karta współrzędnych).
- **Lewa strona mapy:** pływająca nakładka **„Ostatni ostrzał”** w stylu karty współrzędnych (pod kartą MGRS/UTM/WGS84 w lewym górnym rogu); przycisk **X** (44×44 px) zamyka nakładkę — na dole paska bocznego pojawia się wtedy ikona „Pokaż ostatni ostrzał”, która ją przywraca. Nowa salwa znów pokazuje nakładkę. Opcja w Ustawienia → Ogólne (domyślnie włączona; po wyłączeniu wynik jest kartą w panelu Ostrzał).
- **Lewy górny róg mapy:** karta współrzędnych (MGRS / UTM / WGS84 + wysokość) i kompas (kliknięcie ustawia północ u góry).
- **MapTextPanel — wspólny panel tekstowy mapy:** karta współrzędnych (`GridHud`), nakładka „Ostatni ostrzał” (`LastSalvoOverlay`) i podpowiedzi `MapHint` (pod lewą linią celownika) używają jednego stylu: ciemny półprzezroczysty prostokąt `bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] backdrop-blur-sm`, **bez ramki, zaokrąglenia i cienia** (stała `MAP_TEXT_PANEL_CLASS` w `src/components/mapTextPanel.ts`). Cień `--shadow-popover` mają tylko uniesione kontrolki (przyciski ikonowe, neutralny stan przycisków mapy, „Zatwierdź” w PickBanner), nie tekstowe panele mapy.
- **Lewy pasek boczny:** **Ostrzał** (ikona celownika; aktywny tryb podświetlony), **Rejestr trafień** (osobna szuflada z tabelą trafień i potwierdzeń), **Ustawienia**. Moduły „Narzędzia” i „Warstwy GeoJSON” są wyłączone z paska (opis w Ustawienia → Moduły).

## Jak oddać strzał (krok po kroku)

1. **Tryb Ostrzał** jest domyślny po uruchomieniu (celownik i przyciski mapy widać od razu). Jeśli wyszedłeś X-em, kliknij ikonę **Ostrzał** na pasku bocznym lub włącz tryb ponownie.
2. **Wybierz środek ogniowy** na górze panelu Ostrzał (moździerz / artyleria klasyczna / artyleria rakietowa) — pod przełącznikiem widać jego zasięgi (min / optymalny / maks.).
3. **Upewnij się, że masz stanowisko:** przycisk **GPS** na dole mapy (zielony = dobra pozycja; pomarańczowy = łączenie/słaba; czerwony = wyłączona/błąd). Gdy nie ma pozycji albo chcesz ją nadpisać, kliknij przycisk **strzałki w dół w linię** obok GPS: przesuń mapę pod celownikiem i kliknij **Zatwierdź** (albo **Anuluj**). To ustawia ręczne stanowisko (mock GPS).
4. **Wskaż obszar celu:** w panelu Ostrzał „Wskaż cel na mapie” lub przycisk celownika w prawym górnym rogu mapy. Przesuwaj mapę pod celownikiem: celownik **czerwony z „!”** = cel poza zasięgiem (przycisk „Wskaż cel” gaśnie), w zasięgu przycisk ma **ciemną ramkę i ikonę w kolorze ciemnozielonym**. Zatwierdź przyciskiem **Zatwierdź** (na dole, wyśrodkowany na pionowej linii celownika); **Anuluj** obok cofa wskazywanie.
5. **Sprawdź cel:** na mapie pojawia się zielone koło obszaru celu z rozrzutem rosnącym z odległością; w panelu Ostrzał widać odległość, rozrzut, azymut i współrzędne celu.
6. **Oddaj strzał:** przycisk **Ostrzał** (rakieta) po prawej stronie, na połowie wysokości ekranu — gdy system jest gotowy, ma **ciemne tło i czerwoną ramkę/ikonę**. Kliknij go.
7. **Lot pocisku:** przycisk zostaje zablokowany, rakieta **pulsuje**, a po jej lewej stronie (na linii celownika) odlicza **licznik `0,00 s`** (czas zależy od odległości i środka ogniowego). Po uderzeniu (albo od razu, gdy animacja pocisku jest wyłączona w Ustawienia → Ogólne) wynik trafia do panelu Ostrzał / nakładki **„Ostatni ostrzał”** po lewej stronie, do historii salw oraz — jeśli skonfigurowano Wysyłkę — zostaje wysłany do relay, a potwierdzenia odbiorców widać w **„Rejestrze trafień”**.
8. **Wyjście z trybu:** przycisk **X „Wyjdź z trybu ostrzału”** w prawym górnym rogu mapy. Historia salw i rejestr trafień zostają zapisane lokalnie.

## Uruchomienie

Wymagania: Node.js + npm.

```bash
npm install
npm run dev
```

Przydatne skrypty:

```bash
npm run build       # typecheck + build produkcyjny do dist/
npm run preview     # podgląd builda
npm run typecheck   # sama kontrola typów
npm run version:sync # synchronizacja package.json z CHANGELOG.md
```

PWA najlepiej testować na buildzie z `npm run preview` (na `localhost`). GPS i instalacja PWA wymagają bezpiecznego kontekstu — `localhost` lub HTTPS. Wejście przez `http://<adres-LAN>` w telefonie może zablokować geolokalizację.

## Struktura

```
src/
├─ modules/       # samodzielne moduły (manifest, store, UI, logika)
│  ├─ map-core/   # mapa bazowa, DEM, 3D
│  ├─ grids/      # MGRS/UTM/WGS84 (matematyka + nakładka + HUD)
│  ├─ location/   # GPS, przycisk statusu GPS na mapie (bez szuflady)
│  ├─ tools/      # pomiar, kątomierz, znaczniki (wyłączony z menu)
│  ├─ draw/       # warstwy GeoJSON (wyłączony z menu)
│  ├─ ballistic/  # obszar celu, ostrzał, geometria, historia salw, nakładka „Ostatni ostrzał”
│  ├─ hits/        # Rejestr trafień (osobna szuflada)
│  ├─ settings/   # siatki, ogólne, wysyłka, kod QR, wygląd, moduły, deweloperskie
│  └─ (menu kontekstowe: src/components/RadialContextMenu.tsx + src/lib/contracts/contextMenu.ts)
├─ salva-hit-relay/ # osobny serwer trafień (Node.js + ws, Docker Compose, strona testowa)
├─ lib/           # platforma, i18n, fasada mapy (api.ts) + runtime, kontrakty, geometria
├─ components/    # shell (rail, szuflada, pasek wskazywania) i UI
└─ styles/        # tokeny ciemnego motywu
```

Zasady pracy i wersjonowania: `AGENTS.md`. Zasady rozwoju i schemat budowy (granice modułów, fasada mapy, checklisty): `ARCHITECTURE.md`. Integracja wysyłki punktu trafienia do GPS Relay (protokół, braki, propozycja promienia): `UPLINK.md`. Plan i specyfikacja: `PLAN.md`. Wersja i historia zmian: `CHANGELOG.md` (jedyne źródło prawdy).

## Wysyłka — protokół GPS relay

Adapter `UplinkPort` (`src/lib/platform/web.ts`) po zakończeniu animacji pocisku wysyła `GET <endpoint>?id=<trackerId>&lat=<lat>&lon=<lon>&time=<epoch s>` (protokół OsmAnd `/osmand` z `Node_GPS_Relay`): `lat`/`lon` w stopniach dziesiętnych (6 miejsc), `time` w sekundach epoch z chwili uderzenia. Serwer nie wymaga nagłówków ani autoryzacji; z racji braku CORS przeglądarka wysyła żądanie w trybie `no-cors` (odpowiedź nie jest czytana). Relay nie kolejkuje punktów — aplikacja mobilna musi być połączona przez WebSocket i mieć zarejestrowany kod trackera (np. `salva-trafienie`), inaczej serwer zwraca `ignored` i punkt przepada. Konfiguracja i dziennik: Ustawienia → Wysyłka.
