# Salva — AGENTS.md

## Czym jest to repo

`Salva` to nowa aplikacja mobilna (komputer balistyczny / symulacja ostrzału artyleryjskiego) budowana od zera na bazie doświadczeń i wyglądu mobilnego Horyzontu. To osobne repozytorium w kontenerze `Horyzont-Alpha`.

- `Horyzont/` i `Horyzont-Plugins/` są **tylko referencją** (wygląd, tokeny, matematyka siatek, wzorce mapy) — nigdy nie importujemy z nich kodu ani nie modyfikujemy ich.
- Aplikacja jest **mobile-only** (jeden shell, zero gałęzi desktop).
- Aplikacja jest **modularna od pierwszego dnia** — moduły w rejestrze repo, jeden spójny wygląd.
- Bazujemy na mapie: MapLibre, tło kafli, przechył 3D na dotyk, siatki MGRS/UTM/WGS84, rysowanie po GeoJSON.
- Bez Google Drive i bez synchronizacji chmurowych. Zapis lokalny. Pobieranie pozycji GPS przez aplikację.
- Stack: Vite + React + TypeScript + Tailwind v4 + MapLibre GL + Zustand (szczegóły w `PLAN.md`).

## Zasady pracy

1. **Specyfikacja first** — plan żyje w `PLAN.md`; przed większymi zmianami sprawdź, czy zgadzają się z ustaleniami.
2. **Zero zaślepek** — nie twórz plików i kodu bez realnej funkcji; brak martwych placeholdery udających działanie.
3. **Jeden wygląd** — wszystkie panele i moduły korzystają z jednego shella mobilnego i tokenów (motyw ciemny).
4. **Brak TODO.md** — nie twórz plików `TODO.md`; plan żyje w `PLAN.md`.
5. **Raport krótki** — jedno zdanie statusu, potem wynik.
6. **Pytania** — pytania do użytkownika tylko przez narzędzie `question`, nie w treści odpowiedzi.
7. **Zmiany w `Horyzont-Alpha/.opencode/`** — tylko na wyraźne polecenie użytkownika.
8. **Git** — lokalne repo, `npm` + `package-lock.json`. Jeżeli planowana zmiana drastycznie zmienia aplikację, **zawsze zasugeruj użytkownikowi utworzenie osobnej gałęzi w drzewie Git** przed rozpoczęciem prac.
9. **Język i i18n** — interfejs tylko po polsku, ale każdy tekst przechodzi przez system i18n ze słownikiem PL przygotowanym pod przyszłe tłumaczenia.

## Wersjonowanie (obowiązkowe)

- **Jedno źródło prawdy:** `CHANGELOG.md` w katalogu głównym repo. Zawiera aktualną wersję (np. `Aktualna wersja: 0.1.0`) oraz changelog.
- Zaczynamy od **0.1.0**. Inne pliki/UI nie są źródłem wersji — `package.json` i UI muszą być zsynchronizowane z `CHANGELOG.md` mechanizmem (np. skrypt/Vite define).
- **Pilnuj numeru wersji przy każdej zmianie:** każda zmiana w kodzie, która wpływa na działanie aplikacji, wymaga wpisu i podbicia wersji w `CHANGELOG.md` (patch/minor/major zgodnie z semver; na etapie prototypu 0.x minor = nowe funkcje, patch = poprawki).
- **Changelog wyłącznie po polsku** — bez angielskich wpisów, bez mieszania języków.
- Nie duplikuj numeru wersji w wielu plikach ręcznie; jeśli build generuje kopię (np. w `package.json`), rób to skryptem z `CHANGELOG.md`.

## Modularność (obowiązkowe)

- Każdy moduł w `src/modules/<id>/` jest **totalnie samodzielny**: własny manifest (`index.ts`), własny store/stan, komponenty, logika, ewentualne testy i style specyficzne.
- Moduł **nie importuje wnętrza** innego modułu — komunikacja wyłącznie przez publiczny kontrakt (`SalvaModule`, porty platformy, wspólne eventy/komendy, rejestr modułów).
- Wspólny kod (shell, tokeny, i18n, porty, typy domeny) żyje poza modułami w `src/lib/` i `src/components/`; moduł może z niego korzystać, ale nie może go modyfikować „pod siebie”.
- **Agent budujący zawsze ocenia wpływ proponowanych zmian na pozostałe moduły** i informuje użytkownika, które moduły lub kontrakty współdzielone są dotknięte.
- Dodanie/odjęcie modułu nie może wymagać zmian w innych modułach (poza wpisem w rejestrze/konfiguracji).

## Przenośność natywna (Android / Capacitor / Tauri)

- Aplikację piszemy z myślą o późniejszym **opakowaniu Capacitorem/Tauri lub przepisaniu na natywny Android**.
- Domena, obliczenia i store'y w czystym TypeScript — bez bezpośrednich wywołań DOM/przeglądarkowych API w logice modułów.
- Dostęp do GPS, storage'u, HTTP, zegara i innych usług platformy przechodzi przez **porty** (`src/lib/platform/`) z adapterami webowymi; podmiana na natywne/Capacitor odbywa się przez nowy adapter, bez zmian w modułach.
- Unikaj zależności od specyfiki Next.js/SSR; budujemy statyczny frontend (SPA/PWA), gotowy do pakowania i pracy w WebView.

## Układ repo

```
Salva/
├─ AGENTS.md          # ten plik
├─ PLAN.md            # plan i specyfikacja
├─ CHANGELOG.md       # jedyne źródło wersji + changelog (PL)
├─ src/
│  ├─ modules/        # samodzielne moduły (manifest, store, UI, logika)
│  ├─ lib/            # platforma, i18n, wspólne typy/format
│  ├─ components/     # shell i wspólne komponenty UI
│  └─ styles/         # tokeny i style globalne
└─ public/            # ikony PWA, assety
```

## Konwencje

- Nazwa repo/projektu: `Salva`.
- Współrzędne: MGRS, UTM, WGS84 (matematyka przeniesiona z `Horyzont/lib/grid/*` jako referencja, bez importu z Horyzontu).
- Warstwy/rysowanie: GeoJSON, zapis lokalnie.
- Persystencja: tylko lokalnie (IndexedDB/localStorage), bez Drive/sync.
- Motyw: tylko ciemny. Język: PL (i18n gotowe pod tłumaczenia).
- Panel opcji/ustawień: płaska lista wierszy oddzielonych pojedynczą linią (`divide-y`), bez samodzielnych kart i zbędnych obramowań wokół opcji; lewa kolumna kategorii jest jedynym „nagłówkiem”.
