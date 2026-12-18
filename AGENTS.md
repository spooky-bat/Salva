# Salva — AGENTS.md

## Czym jest to repo

`Salva` to nowa aplikacja mobilna (komputer balistyczny / symulacja ostrzału artyleryjskiego) budowana od zera na bazie doświadczeń i wyglądu mobilnego Horyzontu. To osobne repozytorium w kontenerze `Horyzont-Alpha`.

- `Horyzont/` i `Horyzont-Plugins/` są **tylko referencją** (wygląd, tokeny, matematyka siatek, wzorce mapy) — nigdy nie importujemy z nich kodu ani nie modyfikujemy ich.
- Aplikacja jest **mobile-only** (jeden shell, zero gałęzi desktop).
- Aplikacja jest **modularna od pierwszego dnia** — moduły w rejestrze repo, jeden spójny wygląd.
- Bazujemy na mapie: MapLibre, tło kafli, przechył 3D na dotyk, siatki MGRS/UTM/WGS, rysowanie po GeoJSON.
- Bez Google Drive i bez synchronizacji chmurowych. Zapis lokalny. Pobieranie pozycji GPS przez aplikację.
- Stack: Next.js + React + TypeScript + Tailwind v4 + MapLibre GL (szczegóły i skrypty dopiero po specyfikacji — nie twórz `package.json` ani `src/` przed jej dostarczeniem).

## Zasady pracy

1. **Specyfikacja first** — nie pisz kodu aplikacji, dopóki użytkownik nie dostarczy specyfikacji do `PLAN.md`.
2. **Zero zaślepek** — nie twórz plików `package.json`, configów ani struktury `src/`, dopóki nie ma realnego kodu.
3. **Jeden wygląd** — wszystkie panele i moduły korzystają z jednego shella mobilnego i tokenów (plus ewentualne warianty light/dark, jeśli ustalone).
4. **Brak TODO.md** — nie twórz plików `TODO.md`; plan żyje w `PLAN.md`.
5. **Raport krótki** — jedno zdanie statusu, potem wynik.
6. **Pytania** — pytania do użytkownika tylko przez narzędzie `question`, nie w treści odpowiedzi.
7. **Zmiany w `Horyzont-Alpha/.opencode/`** — tylko na wyraźne polecenie użytkownika.
8. **Git** — lokalne repo, `npm` + `package-lock.json`, commity dopiero po działającym kamieniu milowym (albo na wyraźne polecenie).

## Układ repo (docelowy)

```
Salva/
├─ AGENTS.md          # ten plik
├─ PLAN.md            # plan i specyfikacja (uzupełniane przez użytkownika)
├─ <aplikacja>/       # pliki aplikacji — powstanie po specyfikacji
└─ ...
```

## Konwencje (robocze, do potwierdzenia)

- Nazwa repo/projektu: `Salva`.
- Współrzędne: MGRS, UTM, WGS84 (port matematyki z `Horyzont/lib/grid/*` jako referencja).
- Warstwy/rysowanie: format GeoJSON.
- Lokalizacja/persystencja: tylko lokalnie (IndexedDB/localStorage), bez Drive.

## Status

- [ ] specyfikacja dostarczona do `PLAN.md`
- [ ] szkielet aplikacji
