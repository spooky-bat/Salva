# Plan — backend odczytu ostrzałów i trafień („centrum operacji”)

Status: **PLAN — nierozpoczęte** (2026-12-19). Cel: móc po ćwiczeniu (i w trakcie) zobaczyć, jakie były ostrzały artyleryjskie i kto oberwał.

## Cel

Jedno miejsce (API + prosta strona), gdzie widać:

- **operacje** (`opID`) — kto brał udział, co się działo,
- **trafienia (ostrzały)** — kolejne `hit` z Salvy: czas, punkt (`lat`/`lon`), `hit_radius`, `hitId`, `id` zgłoszenia,
- **uczestników (odbiorników)** — kto (receiverId, label) był online, gdzie był (`receiver_location`), kiedy,
- **efekt trafienia** — kto został trafiony: dla każdego trafienia lista odbiorników, których **ostatnia znana pozycja** w chwili trafienia leży w promieniu `hit_radius` (Haversine) — status `trafiony` / `poza` / `nieznana pozycja` (brak lub zbyt stara lokalizacja),
- **potwierdzenia** — kto kliknął `ack` (`acknowledged`), o której (z `receivedAt`).

To rozszerzenie **istniejącego** `salva-hit-relay` (ten sam proces, ten sam port, ta sama domena) — **nie** nowy serwer. Protokół Salvy i odbiornika bez zmian.

## Zasada liczenia „trafiony”

Serwer liczy to wyłącznie na potrzeby odczytu (do raportu), odbiornik nadal może liczyć u siebie:

1. Dla trafienia `hit` bierzemy jego czas `receivedAt` i `hit_radius`.
2. Dla każdego odbiornika bierzemy jego **najnowszą** pozycję z `receiver_location` zarejestrowaną **nie później niż** `receivedAt` (i nie starszą niż np. 5 min — do parametru `POSITION_MAX_AGE_MS`).
3. Odległość Haversine(pozycja, punkt trafienia) `<= hit_radius` → **trafiony**; `>` → **poza**; brak pozycji/bardzo stara → **nieznana pozycja**.
4. Zapisujemy wynik w chwili trafienia („snapshot”) — pozycje mogą się później zmieniać, a efekt trafienia ma zostać.

## Co trzeba dodać (zakres)

### 1. Trwałość danych (obecnie tylko RAM)

- **SQLite** (lekkie, jeden plik na wolumenie Dockera) albo prosty zapis JSONL/JSON na dysk.
- Tabele/encje: `operations`, `hits`, `receivers`, `receiver_locations`, `acks`, `hit_results` (snapshot efektu).
- Retencja: np. dane operacji kasowane po `RETENTION_DAYS` (domyślnie 30) — do ustalenia.
- Restart kontenera nie kasuje historii (dziś rejestr w RAM przepada).

### 2. Autoryzacja odczytu

- Osobny token/klucz administracyjny (`ADMIN_TOKEN` w env) dla odczytu i panelu — dane lokalizacyjne są wrażliwe; **nie** wystawiać publicznie jak `/salva-hit`.
- Zapis (trafienia, `register`, `ack`, `receiver_location`) bez zmian — dalej tylko `opID` (prototyp, zamknięte grono).

### 3. API odczytu (HTTP GET, JSON, nagłówek/query z tokenem)

- `GET /salva-hit/operations` — lista operacji: `opID`, pierwsze/ostatnie zdarzenie, liczba trafień, liczba odbiorników, liczba potwierdzeń.
- `GET /salva-hit/operations/:opID` — podsumowanie: odbiorcy (id, label, ostatnia pozycja, online/offline), trafienia, potwierdzenia.
- `GET /salva-hit/operations/:opID/hits` — lista trafień z efektem (kto trafiony / poza / nieznana pozycja).
- `GET /salva-hit/operations/:opID/hits/:hitId` — szczegóły trafienia (wszyscy odbiorcy + odległość od trafienia + wynik + ack).
- `GET /salva-hit/operations/:opID/receivers` — lista odbiorników z ostatnią pozycją.
- Format dat: ISO 8601 (spójnie z WS). Paginacja opcjonalna.

### 4. Prosta strona „centrum operacji”

- Jeden plik HTML serwowany pod np. `/salva-hit/admin` (token w polu, zapis w localStorage) — bez frameworka, jak `test-client/index.html`.
- Widoki: lista operacji → operacja: tabela trafień (czas, `hitId`, `lat`/`lon`, `hit_radius`, liczba trafionych) i tabela uczestników (id, label, pozycja, ostatni kontakt, trafiony/poza/nieznana).
- Podgląd na żywo (opcjonalnie w fazie 2): odświeżanie co 5–10 s albo WS tylko do odczytu.

## Fazy

1. **Faza 1 (minimum):** SQLite + zapis `hits`, `receiver_locations`, `acks`, `hit_results`; API `operations` + `hits` + `receivers` z tokenem; strona admin tylko do odczytu historii.
2. **Faza 2:** podgląd na żywo (auto-odświeżanie / WS read-only), filtry (data, opID, receiverId), eksport CSV/JSON.
3. **Faza 3 (opcjonalnie):** pokazanie potwierdzeń w Salvie (WS `hit_ack` albo HTTP status — patrz `STAN.md`), ponawianie alarmu do `ack`.

## Karty QR użytkowników (docelowa integracja z backendem misji)

Przy budowie backendu serwera zarządzającego misją **kody QR będą służyć do wydawania każdemu użytkownikowi karty z kodem QR**:

- przy tworzeniu/przypisaniu uczestnika misji backend generuje dla niego **kartę z kodem QR** (do wydruku lub pokazania na ekranie),
- karta zawiera konfigurację urządzenia w formacie rozpoznawalnym przez **Salva RX** (`FORMATY_QR.md`: JSON `{ serverUrl, opID, receiverId, label }` — albo rozszerzenie tego formatu o identyfikator misji/użytkownika, jeśli będzie potrzebny),
- użytkownik skanuje QR w Salva RX → formularz wypełnia się danymi jego urządzenia (serwer, operacja/misja, `receiverId`, `label`) → potwierdza „Połącz”,
- generator QR w Salvie (Ustawienia → Kod QR) służy do szybkiego tworzenia takich kodów ad hoc; docelowo karty QR generuje backend misji i są one powiązane z konkretnym użytkownikiem/operacją,
- w rejestrze (panel „centrum operacji”) karta/QR pozwala powiązać `receiverId` z konkretną osobą i misją (kto oberwał, kto potwierdził, gdzie był).

Do ustalenia przy projektowaniu backendu misji: dokładny wzór karty QR (sam JSON czy link `salva://`/`salva-rx://`), czy kod jest jednorazowy/krótkotrwały, czy zawiera token autoryzacyjny misji.

## Czego ten plan NIE zmienia

- Protokół Salvy (`GET /salva-hit`, parametry) — bez zmian.
- Protokół odbiornika (`register`, `heartbeat`, `hit`, `ack`, `receiver_location` → `ack_ok`, `hit_ack`, `hit`) — bez zmian.
- Zasada: trafienie bez aktywnej operacji nadal jest `ignored` (brak kolejki).
- Brak autoryzacji zapisu (prototyp) — poza zakresem fazy 1.

## Do ustalenia przed startem

- Retencja danych (ile dni trzymamy historię) i gdzie trzymamy plik DB (wolumen Dockera na Mikrusie).
- Czy admin ma być pod osobną subdomeną, czy ścieżką `/salva-hit/admin` na tej samej domenie.
- Czy „trafiony” liczymy tylko z pozycji ≤ 5 min przed trafieniem, czy inny limit.
- Czy odbiornik ma dostawać informację zwrotną „jesteś trafiony” z serwera, czy liczy to sam (dziś: sam).
