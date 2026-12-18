# Salva — PLAN

> Miejsce na plan i specyfikację. Uzupełniane przez użytkownika; agenci dopisują tu ustalenia po każdej decyzji.

## 1. Cel aplikacji

_(do uzupełnienia — co dokładnie robi komputer balistyczny Salva, jakie ma wejścia/wyjścia i jak współpracuje z serwerem)_

## 2. Moduły i funkcje

_(do uzupełnienia — lista modułów, panele, kolejność pracy operatora)_

## 3. Protokół serwera / wysyłka wyniku

_(do uzupełnienia — URL, metoda GET, parametry, moment wysłania, uwierzytelnienie, odpowiedź, obsługa błędów/offline)_

## 4. Mapa i siatki

- MapLibre, tło kafli, 3D/terrain: _(do ustalenia)_
- Siatki: MGRS, UTM, WGS84 — wzorzec z Horyzontu `lib/grid/`
- Rysowanie: warstwy GeoJSON
- Offline / PMTiles: _(do ustalenia)_

## 5. Wygląd i shell

- Mobile-only; wzorzec wizualny: mobilny shell Horyzontu (lewy rail, szuflady, panel frame)
- Tokeny, fonty, motyw, język: _(do ustalenia)_

## 6. Założenia techniczne

- Next.js + React + TypeScript + Tailwind v4 + MapLibre GL
- npm + `package-lock.json`, lokalny git
- Zapis lokalny (IndexedDB/localStorage), bez Google Drive, bez sync
- GPS: pobieranie pozycji przez aplikację
- PWA/offline: _(do ustalenia)_

## 7. Status / kamienie milowe

- [ ] specyfikacja od użytkownika
- [ ] szkielet repo i aplikacji
- [ ] mapa + siatki
- [ ] moduły i protokół wysyłki
