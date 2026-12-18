# Salva

Mobilny symulator komputera balistycznego do ćwiczeń MILSIM / ASG / LARP. Działa jako instalowalna PWA (ciemny motyw, interfejs po polsku).

## Co potrafi

- Shell mobilny: pasek boczny `54 px`, szuflada panelu i obszar mapy jako kolumny flex — **szuflada nie zasłania mapy**, tylko ją zwęża (`map.resize()`), zostawiając na telefonie wąski pasek mapy (min. 64 px). Nakładki (HUD, etykiety siatek, celownik, baner wskazywania, menu kontekstowe) liczą pozycje względem kontenera mapy.
- Mapa MapLibre: OSM, DEM Terrarium, hillshade, teren 3D (przechył i obrót dotykiem) oraz przełącznik widoku 2D/3D — w 2D siatki są płaskie i proste, w 3D układają się po rzeźbie terenu. Odznaczenie przycisku góry w widoku 3D automatycznie wraca do płaskiego 2D.
- Automatyczna siatka **MGRS / UTM / WGS84** (jedna aktywna na raz) z etykietami linii i kwadratów/GZD na mapie oraz HUD ze współrzędnymi i wysokością; wybór siatki, koloru i jasności w Ustawieniach → Siatki.
- Lokalizacja GPS urządzenia (znacznik + pierścień dokładności).
- Narzędzia: pomiar odległości i azymutu, odczyty wysokości, znaczniki z etykietą.
- Warstwy GeoJSON: zapis lokalny, podgląd, usuwanie, eksport pliku `.geojson`.
- Obszar celu: zielone półprzezroczyste koło z przerywaną obwódką i regulowanym promieniem. Wskazywanie celu odbywa się przez przesuwanie mapy pod statycznym celownikiem w środku widoku (linie do krawędzi mapy) i zatwierdzenie przyciskiem „Zatwierdź”; pomiar i znaczniki nadal wybiera się dotknięciem mapy.
- „Ostrzał”: tryb Ostrzał włącza się ikoną w pasku bocznym i od razu pokazuje celownik w środku mapy; trwa do ręcznego wyjścia (ponowne kliknięcie ikony lub X „Wyjdź z trybu ostrzału” na mapie), a szufladę można zwijać bez wychodzenia z trybu. Na mapie (prawy górny róg) są przyciski „Oznacz” (zatwierdza środek celownika jako obszar celu) i „Ognia” (strzał). Losuje punkt trafienia wewnątrz koła, rysuje linię od pozycji GPS i liczy odległość, azymut oraz przewyższenie. Bez fizyki toru. Na górze panelu przełącznik środka ogniowego (moździerz / artyleria klasyczna / artyleria rakietowa) z własnymi limitami zasięgu — ostrzał poza zasięgiem jest zablokowany. W trybie Ostrzał wokół pozycji własnej (GPS lub mock) rysowany jest pierścień zasięgu; poza pierścieniem celownik zmienia się na czerwony z trójkątem „!”, a zatwierdzenie celu poza zasięgiem jest odrzucane. Rysunki obszaru celu i ostatniej salwy są widoczne tylko w trybie Ostrzał — wyjście z trybu czyści mapę. Gdy nie ma pozycji GPS, w sekcji „Stanowisko (GPS)” można ręcznie ustawić stanowisko na mapie (mock GPS).
- Wysyłka (Ustawienia → Wysyłka): konfiguracja endpointu i nagłówka autoryzacji oraz lokalny dziennik. Protokół GET nie jest jeszcze ustalony — wpisy są na razie tylko lokalne (mock).
- Opcje wyglądu (Ustawienia → Wygląd): podgląd kształtu celownika i wybór jego koloru (czarny, czerwony, zielony, biały); kolor jest zapisywany lokalnie i obowiązuje w trybie wskazywania celu.
- Opcje deweloperskie (Ustawienia → Deweloperskie): numery slotów lewego paska (`S01..SNN`), numery slotów menu kontekstowego (`W1`/`W2`), podgląd menu na środku ekranu oraz **ręczna lokalizacja (mock GPS)** — wskaż na mapie lub ustaw w środku mapy, żeby testować bez prawdziwego GPS (pozycja działa w module Lokalizacja i jako stanowisko w Ostrzale).
- Menu kontekstowe (prawy przycisk myszy na mapie lub obiekcie mapowym): dwupierścieniowe menu w kształcie wycinków koła — 6 kategorii i po 4 opcje, wybór opcji pokazuje lokalny komunikat (akcje do podpięcia później).

Wszystkie dane zostają na urządzeniu (localStorage). Brak chmury i synchronizacji.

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
│  ├─ location/   # GPS
│  ├─ tools/      # pomiar, kątomierz, znaczniki
│  ├─ draw/       # warstwy GeoJSON
│  ├─ ballistic/  # obszar celu, ostrzał, geometria, historia salw
│  ├─ settings/   # siatki, ogólne, wysyłka, deweloperskie (wersja, język, motyw)
│  └─ (menu kontekstowe: src/components/RadialContextMenu.tsx + src/lib/contracts/contextMenu.ts)
├─ lib/           # platforma, i18n, runtime mapy, kontrakty, geometria
├─ components/    # shell (rail, szuflada, pasek wskazywania) i UI
└─ styles/        # tokeny ciemnego motywu
```

Zasady pracy i wersjonowania: `AGENTS.md`. Plan i specyfikacja: `PLAN.md`. Wersja i historia zmian: `CHANGELOG.md` (jedyne źródło prawdy).

## Wysyłka — co dalej

Protokół ramki GET po stronie serwera nie jest jeszcze ustalony. Miejsce na właściwy adapter to port `UplinkPort` (`src/lib/platform/ports.ts`) z obecnym adapterem-mockiem w `src/lib/platform/web.ts`; punkt trafienia jest już przekazywany w WGS84 (dodatkowo MGRS i znacznik czasu). Po ustaleniu protokołu wystarczy podmienić adapter (np. na wywołanie `platform.http.get`) — moduł ostrzału i dziennik wysyłek zostają bez zmian.
