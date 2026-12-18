# Salva — dziennik zmian

Aktualna wersja: 0.3.0

> Ten plik jest jedynym źródłem prawdy dla numeru wersji i changelogu.
> Changelog prowadzimy wyłącznie po polsku. Numery zgodne z semver (0.x).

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
