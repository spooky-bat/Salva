# Salva — wysyłka punktu trafienia (Salva Hit Relay)

Dokument opisuje aktualny protokół wysyłania trafienia z Salvy do serwera **Salva Hit Relay** (`salva-hit-relay/`): `POST` z JSON-em, odpowiedź serwera i potwierdzenia `hit_ack`.

## Przepływ

```text
Salva (PWA)
  └─ completeFlight() / natychmiast przy animacji OFF
       └─ useUplinkStore.submitSalvo({ lat, lon, mgrs, wgs84, at, hitRadiusM })
            └─ platform.uplink.send(payload, config)  [src/lib/platform/web.ts]
                 └─ fetch POST <endpoint>
                      Content-Type: application/json
                      { opID, id, lat, lon, hit_radius, time }
                      └─ Salva Hit Relay  POST /salva-hit
                           ├─ odpowiedź JSON: { status: "ok", delivered, hitId }
                           │    (albo "ignored" / błąd)
                           └─ WebSocket: { type: "hit", hitId, ... } → odbiorniki RX na opID
                                └─ RX wysyła { type: "ack", opID, hitId, ... }
                                     └─ serwer rozsyła { type: "hit_ack", ... }
                                          ├─ odbiorniki RX
                                          └─ Salva (obserwator WS, okno 150 s)
```

- Wysyłka następuje **dokładnie w chwili uderzenia**: `ballistic/store.ts` woła `submitSalvo` w `completeFlight()` (koniec animacji) oraz od razu w `fire()`, gdy animacja jest wyłączona. Wyjście z trybu Ostrzał w trakcie lotu anuluje strzał — nic nie jest wysyłane.
- `hit_radius` = `SalvoResult.radiusM` — promień obszaru uderzenia/rozrzutu w metrach.

## Żądanie POST

```http
POST <endpoint>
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

| Pole | Źródło w Salvie | Format |
|---|---|---|
| `opID` | `config.opID` | 1–64 znaki `[A-Za-z0-9._:-]`, zaczyna się literą/cyfrą |
| `id` | `config.trackerId` | lowercase `[a-z0-9._:-]`, 1–64 znaki (np. `salva-trafienie`) |
| `lat` | `payload.lat` (punkt trafienia) | stopnie dziesiętne, zaokrąglone do 6 miejsc |
| `lon` | `payload.lon` (punkt trafienia) | stopnie dziesiętne, zaokrąglone do 6 miejsc |
| `hit_radius` | `payload.hitRadiusM` | metry, zaokrąglone do 1 miejsca |
| `time` | `payload.at` | epoch w sekundach (`Math.floor(at / 1000)`) |

Ciało buduje `buildUplinkBody()` w `src/lib/platform/web.ts`. Endpoint musi być pełnym adresem HTTP(S), np. `https://salvahit.bieda.it/salva-hit` albo `http://127.0.0.1:3000/salva-hit`.

## Odpowiedź serwera

| Sytuacja | HTTP | Body |
|---|---|---|
| Przekazano do odbiorników | 200 | `{"status":"ok","delivered":<liczba gniazd>,"hitId":"hit-..."}` |
| Brak aktywnej operacji `opID` (nikt nie zarejestrowany na WS) | 200 | `{"status":"ignored","reason":"brak aktywnej operacji dla tego opID"}` — **brak kolejki**, zgłoszenie przepada |
| Błędne dane / JSON / brak treści | 400 | `{"status":"error","reason":"..."}` |
| Zły `Content-Type` | 415 | `{"status":"error","reason":"wymagany nagłówek Content-Type: application/json"}` |
| Limit zgłoszeń (`RATE_LIMIT_MAX` / okno) | 429 | `{"status":"error","reason":"zbyt wiele zgłoszeń"}` + `Retry-After` (sekundy) |
| Zbyt duża treść (`MAX_BODY_BYTES`) | 413 | `{"status":"error","reason":"treść żądania przekracza ... B"}` |
| Zła metoda / zła ścieżka | 405 / 404 | `{"status":"error","reason":"..."}` |

Serwer wysyła nagłówki CORS (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: POST, OPTIONS`, `Access-Control-Allow-Headers: content-type`), więc przeglądarka wykonuje preflight `OPTIONS` i czyta odpowiedź. W dzienniku Salvy widać `Wysłano (delivered: N)` ze `hitId`, `Zignorowano` albo błąd.

## Potwierdzenia `hit_ack` po stronie Salvy

Po przyjętym trafieniu (`status: "ok"` + `hitId`) Salva otwiera **na 150 s** połączenie WebSocket do tego samego serwera jako **obserwator**:

```json
{ "type": "register", "opID": "salva-demo", "role": "observer" }
```

- Obserwator otrzymuje wyłącznie `hit_ack` (oraz `operation_expired`), **nie** jest liczony w `delivered`, nie tworzy operacji i nie podtrzymuje TTL.
- Kolejne trafienie w oknie 150 s podtrzymuje to samo połączenie (reset timera); zmiana konfiguracji / sesji zamyka połączenie.
- `hit_ack` jest dopasowywany po `hitId` i dopisywany do wpisu dziennika (`applyAck`). Po zamknięciu okna późniejsze `ack` nie jest już odbierane.

Gdzie w Salvie widać potwierdzenia:

1. **Panel Ostrzał → „Ostatni ostrzał”**: „Trafienia potwierdzone: X / Y” i „Potwierdzenia odbioru: N”.
2. **Moduł „Rejestr trafień”**: tabela przyjętych trafień (czas, punkt, promień, delivered, hitId, potwierdzenia) — do 100 ostatnich wpisów dziennika.
3. **Ustawienia → Wysyłka → „Dziennik wysyłek”**: status, `hitId`, lista potwierdzeń (`receiverId (label): status`).

## Konfiguracja i dziennik

- Konfiguracja jest **per sesja strzelania**: `salva.session.<id>.uplink.config.v1` (endpoint, `opID`, `id`).
- Dziennik i potwierdzenia są **per sesja**: `salva.session.<id>.uplink.log.v1` (do 100 wpisów).
- UI: **Ustawienia → Wysyłka** (endpoint, `opID`, `id`, dziennik, licznik trafień/potwierdzeń).

## Szybki test lokalny

```bash
# 1. Relay
cd Salva/salva-hit-relay
npm start                      # http://127.0.0.1:3000

# 2. Smoke test POST (brak odbiornika → ignored)
curl -X POST "http://127.0.0.1:3000/salva-hit" \
  -H "Content-Type: application/json" \
  -d "{\"opID\":\"salva-demo\",\"id\":\"salva-trafienie\",\"lat\":52.23,\"lon\":21.01,\"hit_radius\":120,\"time\":$(date +%s)}"

# 3. Odbiornik: otwórz salva-hit-relay/test-client/index.html, połącz WS,
#    zarejestruj opID salva-demo, potem wyślij trafienie (POST) i potwierdź ack.
```

W Salvie: **Ustawienia → Wysyłka** ustaw endpoint `http://127.0.0.1:3000/salva-hit` (lub `https://salvahit.bieda.it/salva-hit`), `opID` i `id`; zapisz i wykonaj strzał. Szczegóły serwera: `salva-hit-relay/README.md` i `salva-hit-relay/JAK_TO_DZIALA.md`.
