# Salva Hit Relay

Mały serwer (Node.js + `ws`), który przyjmuje **zgłoszenia trafienia** z Salva żądaniem HTTP `POST` z JSON-em i przekazuje je odbiornikom (aplikacji mobilnej / stronie testowej) przez WebSocket — **tylko odbiornikom zasubskrybowanym na dany `opID` (Operation ID)**.

Wzorowany na `Node_GPS_Relay`, ale to **nowy, osobny protokół** (bez OsmAnd, bez parametrów `alt`/`speed`/`bearing`/`batt`). HTTP i WebSocket dzielą jeden port.

> Prosty opis „po ludzku” (kto co gdzie wysyła i co dostaje): **[JAK_TO_DZIALA.md](./JAK_TO_DZIALA.md)**.
> Co działa, czego jeszcze nie ma i co planujemy: **[STAN.md](./STAN.md)**.

## Protokół — HTTP (Salva → serwer)

```http
POST /salva-hit
Content-Type: application/json

{
  "opID": "salva-demo",
  "id": "salva-trafienie",
  "lat": 52.235007,
  "lon": 21.012883,
  "hit_radius": 122.5,
  "time": 1766102620
}
```

| Pole | Wymagane | Opis |
|---|---|---|
| `opID` | tak | Operation ID — 1–64 znaki `[A-Za-z0-9._:-]`, zaczyna się literą/cyfrą (wielkość liter ma znaczenie) |
| `id` | tak | identyfikator zgłaszającego/trackera, lowercase `[a-z0-9._:-]`, 1–64 znaki (np. `salva-trafienie`) |
| `lat` | tak | szerokość geograficzna, stopnie dziesiętne, −90…90 (zaokrąglane do 6 miejsc) |
| `lon` | tak | długość geograficzna, stopnie dziesiętne, −180…180 (zaokrąglana do 6 miejsc) |
| `hit_radius` | tak | promień trafienia w **metrach**, 0…`MAX_HIT_RADIUS_M` (domyślnie 10000), zaokrąglany do 0,1 m |
| `time` lub `timestamp` | tak | epoch w sekundach lub milisekundach; nie starszy niż `MAX_HIT_AGE_MS` (24 h) i nie dalej niż `MAX_FUTURE_SKEW_MS` (5 min) w przyszłość |

- `lat=0&lon=0` jest odrzucane (typowy brak pozycji).
- Wymagany nagłówek `Content-Type: application/json`; treść musi być obiektem JSON (nie tablica). Nieznane pola są ignorowane.
- Tylko `POST` (inne metody → 405); `OPTIONS` → 204 (CORS). Ścieżka inna niż `/salva-hit` → 404. Treść większa niż `MAX_BODY_BYTES` (domyślnie 16 KiB) → 413.

### Odpowiedzi

| Sytuacja | HTTP | Body |
|---|---|---|
| Przekazano do odbiorników | 200 | `{"status":"ok","delivered":<liczba gniazd>,"hitId":"hit-..."}` |
| Brak aktywnej operacji `opID` (nikt nie zarejestrowany na WS) | 200 | `{"status":"ignored","reason":"brak aktywnej operacji dla tego opID"}` — **brak kolejki**, zgłoszenie przepada |
| Błędne pola / JSON / brak treści | 400 | `{"status":"error","reason":"..."}` |
| Zły `Content-Type` | 415 | `{"status":"error","reason":"wymagany nagłówek Content-Type: application/json"}` |
| Limit zgłoszeń (`RATE_LIMIT_MAX` / okno) | 429 | `{"status":"error","reason":"zbyt wiele zgłoszeń"}` + `Retry-After` (sekundy) |
| Zbyt duża treść | 413 | `{"status":"error","reason":"treść żądania przekracza ... B"}` |
| Zła metoda / zła ścieżka | 405 / 404 | `{"status":"error","reason":"..."}` |

Wszystkie odpowiedzi mają nagłówki CORS (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: POST, OPTIONS`, `Access-Control-Allow-Headers: content-type`), więc Salva może wysłać żądanie zwykłym `fetch` i odczytać status oraz `hitId`.

## Protokół — WebSocket (serwer ↔ odbiornik)

Połączenie: `ws://<host>:<port>` lub `wss://<domena>` (dowolna ścieżka, np. `/` albo `/salva-hit`).

Klient (odbiornik) → serwer:

```json
{ "type": "register", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet obserwatora" }
{ "type": "heartbeat", "opID": "salva-demo" }
{ "type": "ack", "opID": "salva-demo", "hitId": "hit-...", "id": "receiver-1", "status": "acknowledged" }
{ "type": "receiver_location", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet",
  "lat": 52.2297, "lon": 21.0122, "accuracy_m": 12.5, "time": 1766102620 }
```

- `register`: `opID` wymagane; `id` (1–64 znaki `[a-z0-9._:-]`, lowercase) i `label` (max 32 znaki) opcjonalne — identyfikują urządzenie odbiornika (podstawa potwierdzeń `ack`). Opcjonalne `role`: `"receiver"` (domyślnie) lub `"observer"` — obserwator (np. Salva) podłącza się tylko do **istniejącej** operacji, otrzymuje wyłącznie `hit_ack` (oraz `operation_expired`), **nie** jest liczony w `delivered`, nie tworzy operacji i jego `heartbeat` nie odświeża TTL; `registered` zwraca `role`. Obserwator na nieistniejącej operacji → `error: unknown_operation`.
- `ack`: potwierdzenie alarmu; `id`/`label` można pominąć (serwer użyje wartości z `register`). `hitId` musi należeć do aktywnej operacji (zachowane ostatnie 200 trafień).
- `receiver_location`: raport pozycji odbiornika; wymaga `opID`, `id`, `lat` (−90…90), `lon` (−180…180); `accuracy_m` (0…100000) i `time` opcjonalne. Wymaga wcześniejszego `register` na `opID`.

Serwer → klient:

```json
{ "type": "registered", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet obserwatora" }
{ "type": "hit", "hitId": "hit-...", "opID": "salva-demo", "id": "salva-trafienie",
  "lat": 52.235007, "lon": 21.012883, "hit_radius": 122.5,
  "timestamp": "2026-12-18T22:26:17.000Z", "receivedAt": "2026-12-18T22:26:17.120Z",
  "source": "salva" }
{ "type": "ack_ok", "opID": "salva-demo", "hitId": "hit-...", "id": "receiver-1",
  "status": "acknowledged", "timestamp": "..." }
{ "type": "hit_ack", "opID": "salva-demo", "hitId": "hit-...", "id": "receiver-1",
  "label": "Tablet", "status": "acknowledged", "timestamp": "...", "ackCount": 1 }
{ "type": "receiver_location", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet",
  "lat": 52.2297, "lon": 21.0122, "accuracy_m": 12.5,
  "timestamp": "...", "receivedAt": "..." }
{ "type": "pong", "opID": "salva-demo", "refreshed": 1 }
{ "type": "operation_expired", "opID": "salva-demo" }
{ "type": "error", "code": "invalid_opID", "reason": "..." }
```

- `hit` dostaje unikalne `hitId` (to samo wraca w odpowiedzi HTTP), które odbiornik potwierdza w `ack`.
- `ack_ok` trafia do potwierdzającego odbiornika, `hit_ack` — do wszystkich odbiorników danej operacji **oraz obserwatorów** (`ackCount` = liczba unikalnych potwierdzających).
- `receiver_location` jest rozsyłane do wszystkich odbiorników danej operacji (i zapisywane w rejestrze operacji; `register` z `id` tworzy wpis odbiornika bez pozycji).
- Jedno połączenie może zarejestrować wiele `opID`.
- Operacja żyje `OPERATION_TTL_MS` (domyślnie 120 s); TTL odświeża `register`/`heartbeat` odbiornika, poprawne trafienie HTTP **albo** `ack`. Wygaśnięcie → `operation_expired`. Stan rejestru (operacje, trafienia, potwierdzenia, pozycje odbiorników) jest tylko w RAM (restart = pusty rejestr).
- Heartbeat WebSocket (ping/pong) co `WS_HEARTBEAT_INTERVAL_MS` (30 s).
- `ALLOWED_ORIGINS` (opcjonalnie, po przecinku) ogranicza origin połączeń WS; puste = bez sprawdzania.

## Uruchomienie lokalne

Wymagania: Node.js ≥ 20.

```bash
cd Salva/salva-hit-relay
npm install
npm start                 # http://127.0.0.1:3000 (HOST/PORT z .env lub domyślne)
# albo: npm run start:env  (czyta .env)
npm test                  # testy integracyjne (node --test)
```

Test ręczny:

```bash
curl -X POST "http://127.0.0.1:3000/salva-hit" \
  -H "Content-Type: application/json" \
  -d "{\"opID\":\"salva-demo\",\"id\":\"salva-trafienie\",\"lat\":52.2297,\"lon\":21.0122,\"hit_radius\":120,\"time\":$(date +%s)}"
# brak odbiornika → {"status":"ignored","reason":"brak aktywnej operacji dla tego opID"}
```

**Strona testowa odbiornika:** otwórz `test-client/index.html` w przeglądarce, wpisz `ws://127.0.0.1:3000`, `opID` (np. `salva-demo`), opcjonalnie `id`/`label` odbiornika, kliknij **Połącz i zarejestruj**, potem **Wyślij testowe trafienie** — wiersz pojawi się w tabeli „Odebrane trafienia” z przyciskiem **Potwierdź** (`ack`), a `curl` zwróci `delivered: 1` i `hitId`. Sekcja **Moja pozycja** wysyła `receiver_location`, a tabela pod nią pokazuje pozycje zgłoszone przez odbiorniki operacji.

## Konfiguracja (`.env` / zmienne środowiskowe)

Wszystkie zmienne są w `.env.example`; puste = domyślne z `src/config.js`. Najważniejsze:

| Zmienna | Domyślnie | Opis |
|---|---|---|
| `HOST` / `PORT` | `127.0.0.1` / `3000` | nasłuch (w Dockerze `0.0.0.0`) |
| `HIT_PATH` | `/salva-hit` | ścieżka HTTP |
| `MAX_BODY_BYTES` | `16384` | maksymalny rozmiar treści żądania POST (bajty) |
| `MAX_HIT_RADIUS_M` | `10000` | maksymalny promień trafienia (m) |
| `MAX_HIT_AGE_MS` / `MAX_FUTURE_SKEW_MS` | 24 h / 5 min | walidacja `time` |
| `OPERATION_TTL_MS` | `120000` | TTL operacji `opID` |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` | 60 / 60000 | limit zgłoszeń na `opID:id` |
| `ALLOWED_ORIGINS` | puste | dozwolone originy WS (po przecinku) |
| `WS_HEARTBEAT_INTERVAL_MS` | `30000` | ping/pong WS |

## Docker / VPS

Repozytorium ma dwa warianty compose (jak `Node_GPS_Relay`):

### 1. `docker-compose.yml` — hit-relay + Caddy (HTTPS/WSS na 80/443)

Dla VPS z wolnymi portami 80/443 i własną subdomeną (rekord DNS A → IP VPS):

```bash
cp .env.example .env    # ustaw HIT_DOMAIN np. salvahit.twoja-domena.pl
docker compose up -d --build
```

- `hit-relay` słucha na porcie 3000 tylko w sieci Dockera; `caddy` wystawia HTTPS/WSS dla `HIT_DOMAIN`.
- Endpoint: `https://<HIT_DOMAIN>/salva-hit`, WebSocket: `wss://<HIT_DOMAIN>`.
- W Portainerze: **Stacks → Add stack → Repository**, Compose path `salva-hit-relay/docker-compose.yml`, zmienna `HIT_DOMAIN` (albo `.env` w katalogu).

**Uwaga:** jeżeli na VPS działa już inny stack z Caddy (np. `Node_GPS_Relay`) i zajmuje 80/443, ten compose nie wstanie na tych portach. Wtedy:
- użyj wariantu mikrusowego (niżej) z osobnym portem i subdomeną, albo
- dodaj usługę `hit-relay` do istniejącego stacka i w jego Caddy dodaj osobną subdomenę kierującą na `hit-relay:3000`.

### 2. `docker-compose.mikrus.yml` — Mikrus (bez Caddy, IPv6, host network)

Mikrus robi HTTPS/WSS sam: subdomena wskazuje na `[IPv6 VPS]:PORT`.

```bash
docker compose -f docker-compose.mikrus.yml up -d --build
```

- Portainer: Compose path `salva-hit-relay/docker-compose.mikrus.yml`, zmienna `PORT` (domyślnie **40258** — wybierz wolny port na VPS, `ss -ltnp | grep :40258`).
- Kontener: `network_mode: host`, `HOST=::` (IPv6), `PORT` z env.
- W panelu Mikrusa dodaj subdomenę (np. `salvahit.bieda.it`) → port `40258`, checkbox „Port źródłowy podaje dane szyfrowane w HTTPS” **odznaczony**.
- Endpoint: `https://<subdomena>/salva-hit`, WebSocket: `wss://<subdomena>`.

Po wdrożeniu sprawdź:

```bash
curl -X POST "https://<twoja-domena>/salva-hit" \
  -H "Content-Type: application/json" \
  -d "{\"opID\":\"salva-demo\",\"id\":\"salva-trafienie\",\"lat\":52.2297,\"lon\":21.0122,\"hit_radius\":120,\"time\":$(date +%s)}"
# {"status":"ignored","reason":"brak aktywnej operacji dla tego opID"} = serwer żyje
```

## Integracja z Salva

W Salva → Ustawienia → Wysyłka ustaw:

- endpoint: `https://salvahit.bieda.it/salva-hit` (lub `http://127.0.0.1:3000/salva-hit`),
- `opID`: ten sam, na który zarejestrował się odbiornik (np. `salva-demo`),
- `id`: np. `salva-trafienie`.

Salva wysyła po uderzeniu pocisku `POST <endpoint>` z JSON-em `{ opID, id, lat, lon, hit_radius, time }` (`hit_radius` = promień obszaru uderzenia/rozrzutu w metrach), czyta odpowiedź (CORS) i pokazuje w dzienniku `Wysłano (delivered: N)`, `Zignorowano` lub błąd. Po przyjętym trafieniu (`hitId`) Salva otwiera okno obserwatora WS (150 s) i odbiera `hit_ack`.
