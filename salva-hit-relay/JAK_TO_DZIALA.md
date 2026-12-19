# Salva Hit Relay — jak to działa po ludzku

Krótki opis „kto, co, gdzie wysyła i co dostaje z powrotem”. Szczegóły techniczne: `README.md`.

## Trzy części

```text
   Salva (telefon/komputer strzelającego)          Odbiornik (telefon/tablet odbierający alarm)
                  │                                                  │
                  │ 1. GET /salva-hit (po uderzeniu pocisku)        │ 3. WebSocket: register + heartbeat
                  ▼                                                  ▼
                         ┌──────────────────────────────────────┐
                         │        Salva Hit Relay (serwer)       │
                         │  https://salvahit.bieda.it            │
                         │  - odbiera trafienie przez HTTP GET   │
                         │  - sprawdza, kto czeka na opID        │
                         │  - wysyła hit przez WebSocket         │
                         └──────────────────────────────────────┘
                                          │
                                          │ 2. WebSocket: { type: "hit", ... }
                                          ▼
                                  Odbiornik dostaje alarm
```

- **Salva** — aplikacja strzelającego. Sama nie łączy się z odbiornikiem; po prostu wysyła informację o trafieniu na serwer.
- **Salva Hit Relay** — mały serwer pośrednik. Przyjmuje trafienie od Salvy i przekazuje je tym odbiornikom, które czekają na ten sam `opID`.
- **Odbiornik** — aplikacja, która ma dostać alarm o trafieniu. Musi być połączona z serwerem przez WebSocket i zarejestrowana na `opID`.

**`opID` (Operation ID)** to wspólny „kanał” operacji, np. `salva-demo`. Salva wysyła trafienie z tym `opID`, a odbiornik rejestruje się na ten sam `opID` — dzięki temu trafienie trafia tylko do właściwego odbiornika, a nie do wszystkich.

---

## 1. Co wysyła Salva (i gdzie)

Po **uderzeniu pocisku** (koniec animacji lotu albo od razu, gdy animacja jest wyłączona) Salva wysyła zwykłe zapytanie HTTP GET na swój endpoint:

```text
GET https://salvahit.bieda.it/salva-hit
      ?opID=salva-demo
      &id=salva-trafienie
      &lat=52.234930
      &lon=21.012851
      &hit_radius=21.0
      &time=1766102620
```

| Co wysyłamy | Znaczenie |
|---|---|
| `opID` | wspólny identyfikator operacji (ten sam w Salva i w odbiorniku) |
| `id` | identyfikator zgłoszenia/trackera (np. `salva-trafienie`) — mówi, że to trafienie z Salvy |
| `lat`, `lon` | punkt trafienia (stopnie dziesiętne WGS84) |
| `hit_radius` | promień obszaru uderzenia/rozrzutu w metrach (np. 21.0) |
| `time` | chwila uderzenia — sekundy od 1970 (Unix epoch) |

Gdzie to się ustawia: **Salva → Ustawienia → Wysyłka** (endpoint, `opID`, `id`).

Co Salva dostaje z powrotem (i pokazuje w dzienniku wysyłek):

- `{"status":"ok","delivered":1}` — trafienie zostało przekazane do 1 odbiornika („Wysłano (delivered: 1)”),
- `{"status":"ignored","reason":"brak aktywnej operacji dla tego opID"}` — nikt nie czekał na ten `opID`, trafienie przepadło (serwer nie kolejkuje!),
- błąd HTTP/sieci — „Błąd wysyłki”.

---

## 2. Co robi serwer

1. Odbiera GET z Salvy i sprawdza dane (`opID`, `id`, `lat`, `lon`, `hit_radius`, `time`).
2. Sprawdza, czy istnieje **aktywna operacja** o tym `opID` — czyli czy odbiornik połączył się przez WebSocket i zarejestrował ten `opID` (i nie wygasł mu czas).
3. Jeśli tak: wysyła komunikat `hit` do **wszystkich odbiorników zarejestrowanych na ten `opID`** i odpowiada Salva `{status:"ok", delivered:N}`.
4. Jeśli nie: odpowiada Salva `{status:"ignored"}` i nic nie wysyła (trafienie nie jest zapisywane na później).

---

## 3. Co robi odbiornik i co dostaje

### Co odbiornik wysyła do serwera (teraz)

Odbiornik łączy się przez WebSocket: `wss://salvahit.bieda.it` i wysyła:

```json
{ "type": "register", "opID": "salva-demo" }
```

Serwer odpowiada:

```json
{ "type": "registered", "opID": "salva-demo" }
```

Potem odbiornik co **25 sekund** wysyła „jestem tu”:

```json
{ "type": "heartbeat", "opID": "salva-demo" }
```

Serwer odpowiada:

```json
{ "type": "pong", "opID": "salva-demo", "refreshed": 1 }
```

Heartbeat utrzymuje operację przy życiu — bez niego (i bez trafień) operacja wygasa po **120 sekundach**. Gdy wygaśnie, serwer wysyła odbiornikowi:

```json
{ "type": "operation_expired", "opID": "salva-demo" }
```

Wtedy odbiornik powinien ponownie wysłać `register`.

### Co odbiornik dostaje (alarm o trafieniu)

Gdy Salva zgłosi trafienie na ten `opID`, odbiornik dostaje:

```json
{
  "type": "hit",
  "opID": "salva-demo",
  "id": "salva-trafienie",
  "lat": 52.23493,
  "lon": 21.012851,
  "hit_radius": 21,
  "timestamp": "2026-12-19T00:03:40.000Z",
  "receivedAt": "2026-12-19T00:03:40.298Z",
  "source": "salva"
}
```

- `lat`, `lon` — gdzie uderzył pocisk (WGS84, stopnie dziesiętne),
- `hit_radius` — promień obszaru trafienia w metrach (do narysowania okręgu),
- `id` — identyfikator zgłoszenia z Salvy (`salva-trafienie`),
- `timestamp` — czas z Salvy (ISO 8601), `receivedAt` — czas przyjęcia przez serwer.

Po rozłączeniu odbiornik powinien połączyć się ponownie (np. po 3 s) i jeszcze raz wysłać `register` — inaczej nie dostanie kolejnych trafień.

---

## 4. Co się dzieje w typowych sytuacjach

| Sytuacja | Co się dzieje |
|---|---|
| Salva strzela, odbiornik jest połączony i zarejestrowany na `opID` | Odbiornik dostaje `hit`, Salva widzi `ok, delivered: 1` |
| Salva strzela, ale nikt nie jest zarejestrowany na `opID` | Serwer zwraca `ignored`, trafienie przepada |
| Odbiornik rozłączył się na chwilę | Po ponownym połączeniu wysyła `register`; trafienia z czasu rozłączenia przepadają |
| Odbiornik nie wysyła heartbeatu przez 120 s | Operacja wygasa (`operation_expired`), trzeba ponownie `register` |
| Salva wyłączyła animację pocisku | Trafienie wysyłane jest od razu po strzale |

---

## 5. Co jest planowane (jeszcze nie działa)

To rozszerzenia protokołu, które dopiszemy później — dziś serwer ich nie obsługuje:

- **potwierdzanie alarmu**: odbiornik ma potwierdzić odbiór trafienia (`ack` z `hitId` i identyfikatorem urządzenia); serwer będzie pilnował, kto potwierdził,
- **identyfikacja urządzenia odbiornika**: `receiverId` + `label` w `register`, żeby było wiadomo, które urządzenie dostało alarm,
- **raportowanie pozycji odbiornika**: odbiornik będzie mógł wysyłać swoją lokalizację, żeby było wiadomo, gdzie są użytkownicy.

Na dziś odbiornik wysyła wyłącznie `register` i `heartbeat` z `opID`.

---

## 6. Szybki test bez Salvy

```bash
curl "https://salvahit.bieda.it/salva-hit?opID=salva-demo&id=salva-trafienie&lat=52.2297&lon=21.0122&hit_radius=120&time=$(date +%s)"
# brak odbiornika: {"status":"ignored","reason":"brak aktywnej operacji dla tego opID"}
# z odbiornikiem:  {"status":"ok","delivered":1}
```

Odbiornik można sprawdzić w `test-client/index.html`: wpisz `wss://salvahit.bieda.it`, `opID` np. `salva-demo`, kliknij **Połącz i zarejestruj**, a potem **Wyślij testowe trafienie**.
