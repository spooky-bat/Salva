# Salva Hit Relay — jak to działa po ludzku

Krótki opis „kto, co, gdzie wysyła i co dostaje z powrotem”. Szczegóły techniczne: `README.md`. Co działa, a czego jeszcze nie ma: `STAN.md`.

> **Ważne (od Salva 0.32.0):** Salva **widzi potwierdzenia alarmu** — po przyjętym trafieniu łączy się z relay jako obserwator WS (`register` z `role: "observer"`, okno 150 s) i odbiera `hit_ack`; pokazuje `hitId` i potwierdzenia w dzienniku wysyłek, liczniki „Trafienia potwierdzone: X / Y” / „Potwierdzenia odbioru: N” w panelu Ostrzał oraz tabelę w osobnej szufladzie „Rejestr trafień” (0.36.0). Brakuje jeszcze trwałego widoku zbiorczego na serwerze — patrz `STAN.md` i `PLAN_PODGLADU.md`.

## Trzy części

```text
   Salva (telefon/komputer strzelającego)          Odbiornik (telefon/tablet odbierający alarm)
                  │                                                  │
                  │ 1. POST /salva-hit (po uderzeniu pocisku)       │ 3. WebSocket: register + heartbeat
                  ▼                                                  ▼
                         ┌──────────────────────────────────────┐
                         │        Salva Hit Relay (serwer)       │
                         │  https://salvahit.bieda.it            │
                         │  - odbiera trafienie przez HTTP POST  │
                         │  - sprawdza, kto czeka na opID        │
                         │  - wysyła hit (z hitId) przez WS      │
                         │  - przyjmuje ack i pozycje odbiornika │
                         └──────────────────────────────────────┘
                                          │
                                          │ 2. WebSocket: { type: "hit", hitId, ... }
                                          ▼
                                  Odbiornik dostaje alarm
```

- **Salva** — aplikacja strzelającego. Sama nie łączy się z odbiornikiem; po prostu wysyła informację o trafieniu na serwer.
- **Salva Hit Relay** — mały serwer pośrednik. Przyjmuje trafienie od Salvy i przekazuje je tym odbiornikom, które czekają na ten sam `opID`.
- **Odbiornik** — aplikacja, która ma dostać alarm o trafieniu. Musi być połączona z serwerem przez WebSocket i zarejestrowana na `opID`.

**`opID` (Operation ID)** to wspólny „kanał” operacji, np. `salva-demo`. Salva wysyła trafienie z tym `opID`, a odbiornik rejestruje się na ten sam `opID` — dzięki temu trafienie trafia tylko do właściwego odbiornika, a nie do wszystkich.

---

## 1. Co wysyła Salva (i gdzie)

Po **uderzeniu pocisku** (koniec animacji lotu albo od razu, gdy animacja jest wyłączona) Salva wysyła żądanie HTTP POST z JSON-em na swój endpoint:

```http
POST https://salvahit.bieda.it/salva-hit
Content-Type: application/json

{
  "opID": "salva-demo",
  "id": "salva-trafienie",
  "lat": 52.234930,
  "lon": 21.012851,
  "hit_radius": 21.0,
  "time": 1766102620
}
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

- `{"status":"ok","delivered":1,"hitId":"hit-..."}` — trafienie zostało przekazane do 1 odbiornika („Wysłano (delivered: 1)”), a `hitId` to identyfikator trafienia, który odbiornik potwierdza,
- `{"status":"ignored","reason":"brak aktywnej operacji dla tego opID"}` — nikt nie czekał na ten `opID`, trafienie przepadło (serwer nie kolejkuje!),
- błąd HTTP/sieci — „Błąd wysyłki”.

---

## 2. Co robi serwer

1. Odbiera POST z JSON-em z Salvy i sprawdza dane (`opID`, `id`, `lat`, `lon`, `hit_radius`, `time`).
2. Sprawdza, czy istnieje **aktywna operacja** o tym `opID` — czyli czy odbiornik połączył się przez WebSocket i zarejestrował ten `opID` (i nie wygasł mu czas).
3. Jeśli tak: nadaje trafieniu unikalny `hitId`, zapisuje je w operacji (ostatnie 200) i wysyła komunikat `hit` do **wszystkich odbiorników zarejestrowanych na ten `opID`**; odpowiada Salva `{status:"ok", delivered:N, hitId}`.
4. Jeśli nie: odpowiada Salva `{status:"ignored"}` i nic nie wysyła (trafienie nie jest zapisywane na później).
5. Przyjmuje od odbiorników `ack` (potwierdzenie alarmu) i `receiver_location` (pozycję odbiornika) i rozsyła je do wszystkich odbiorników tej operacji.

---

## 3. Co robi odbiornik i co dostaje

### Co odbiornik wysyła do serwera

Odbiornik łączy się przez WebSocket: `wss://salvahit.bieda.it` i wysyła:

```json
{ "type": "register", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet obserwatora" }
```

- `opID` — wymagane,
- `id` — identyfikator urządzenia odbiornika (małe litery, myślniki, np. `receiver-1`),
- `label` — czytelna nazwa (np. „Tablet obserwatora”).

Serwer odpowiada:

```json
{ "type": "registered", "opID": "salva-demo", "id": "receiver-1", "label": "Tablet obserwatora" }
```

Potem odbiornik co **25 sekund** wysyła „jestem tu”:

```json
{ "type": "heartbeat", "opID": "salva-demo" }
```

Serwer odpowiada:

```json
{ "type": "pong", "opID": "salva-demo", "refreshed": 1 }
```

Heartbeat utrzymuje operację przy życiu — bez niego (i bez trafień/potwierdzeń) operacja wygasa po **120 sekundach**. Gdy wygaśnie, serwer wysyła odbiornikowi:

```json
{ "type": "operation_expired", "opID": "salva-demo" }
```

Wtedy odbiornik powinien ponownie wysłać `register`.

### Co odbiornik dostaje (alarm o trafieniu)

Gdy Salva zgłosi trafienie na ten `opID`, odbiornik dostaje:

```json
{
  "type": "hit",
  "hitId": "hit-mfx1a2b3-x9y8z7",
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

- `hitId` — unikalny identyfikator tego trafienia (potrzebny do potwierdzenia),
- `lat`, `lon` — gdzie uderzył pocisk (WGS84, stopnie dziesiętne),
- `hit_radius` — promień obszaru trafienia w metrach (do narysowania okręgu),
- `id` — identyfikator zgłoszenia z Salvy (`salva-trafienie`),
- `timestamp` — czas z Salvy (ISO 8601), `receivedAt` — czas przyjęcia przez serwer.

### Potwierdzenie alarmu (`ack`)

Raportujemy **tylko potwierdzenie odbioru** (jedno kliknięcie „POTWIERDŹ ODBIÓR”, `status: "acknowledged"`). Zamknięcie/ukrycie alarmu nie jest osobnym zdarzeniem i nie wysyła się na serwer. GPS **nie** idzie w `ack` — pozycję odbiornik wysyła osobno jako `receiver_location` (w ćwiczeniu wymagane, żeby potwierdzić, że urządzenie faktycznie było w zasięgu trafienia).

Odbiornik, który dostał alarm, wysyła potwierdzenie:

```json
{ "type": "ack", "opID": "salva-demo", "hitId": "hit-mfx1a2b3-x9y8z7", "status": "acknowledged" }
```

(`id`/`label` można pominąć — serwer weźmie je z `register`; można też podać jawnie.)

Serwer odpowiada potwierdzającemu:

```json
{ "type": "ack_ok", "opID": "salva-demo", "hitId": "hit-mfx1a2b3-x9y8z7", "id": "receiver-1",
  "status": "acknowledged", "timestamp": "2026-12-19T00:03:45.000Z" }
```

i informuje **wszystkie** odbiorniki tej operacji:

```json
{ "type": "hit_ack", "opID": "salva-demo", "hitId": "hit-mfx1a2b3-x9y8z7", "id": "receiver-1",
  "label": "Tablet obserwatora", "status": "acknowledged",
  "timestamp": "2026-12-19T00:03:45.000Z", "ackCount": 1 }
```

- `ackCount` = ile urządzeń potwierdziło dane trafienie.
- `hit_ack` dostają też **obserwatorzy** (`register` z `role: "observer"`, np. Salva) — nie są liczeni w `delivered`, nie tworzą operacji i nie podtrzymują TTL; `hit_ack` jest dla nich tylko do odczytu (licznik potwierdzeń w Salvie).
- Nieznany `hitId` lub brak rejestracji → `{"type":"error","code":"unknown_hit"|"not_registered","reason":"..."}`.
- `ack` również podtrzymuje życie operacji.

### Pozycja odbiornika (`receiver_location`)

Odbiornik zgłasza, gdzie jest — w ćwiczeniu **wymagane** (uprawnienie do lokalizacji nadane przy konfiguracji, bez pytania o zgodę przy każdym alarmie; np. po `hit`, przy `ack` i co 10–30 s):

```json
{ "type": "receiver_location", "opID": "salva-demo", "id": "receiver-1",
  "label": "Tablet obserwatora", "lat": 52.2297, "lon": 21.0122,
  "accuracy_m": 12.5, "time": 1766102620 }
```

- `id` wymagane (musi być zarejestrowane na `opID`), `lat`/`lon` wymagane, `accuracy_m` i `time` opcjonalne.
- Serwer zapisuje pozycję i rozsyła ją do wszystkich odbiorników tej operacji:

```json
{ "type": "receiver_location", "opID": "salva-demo", "id": "receiver-1",
  "label": "Tablet obserwatora", "lat": 52.2297, "lon": 21.0122,
  "accuracy_m": 12.5, "timestamp": "2026-12-19T00:03:50.000Z",
  "receivedAt": "2026-12-19T00:03:50.120Z" }
```

- Błędne dane (np. `lat` poza zakresem) → `{"type":"error","code":"invalid_location","reason":"..."}`.

Po rozłączeniu odbiornik powinien połączyć się ponownie (np. po 3 s) i jeszcze raz wysłać `register` — inaczej nie dostanie kolejnych trafień.

---

## 4. Co się dzieje w typowych sytuacjach

| Sytuacja | Co się dzieje |
|---|---|
| Salva strzela, odbiornik jest połączony i zarejestrowany na `opID` | Odbiornik dostaje `hit` z `hitId`, Salva widzi `ok, delivered: 1` |
| Odbiornik potwierdza alarm | Dostaje `ack_ok`, wszyscy odbiorcy operacji dostają `hit_ack` z `ackCount` |
| Salva strzela, ale nikt nie jest zarejestrowany na `opID` | Serwer zwraca `ignored`, trafienie przepada |
| Odbiornik rozłączył się na chwilę | Po ponownym połączeniu wysyła `register`; trafienia z czasu rozłączenia przepadają |
| Odbiornik nie wysyła heartbeatu przez 120 s | Operacja wygasa (`operation_expired`), trzeba ponownie `register` |
| Salva wyłączyła animację pocisku | Trafienie wysyłane jest od razu po strzale |
| Restart serwera | Rejestr operacji, trafień, potwierdzeń i pozycji jest w RAM — przepada, odbiorniki rejestrują się od nowa |

---

## 5. Od czego zacząć w aplikacji odbiornika

1. Formularz: adres WebSocket (`wss://salvahit.bieda.it`), `opID`, `receiverId`, `label`.
2. Połącz, wyślij `register`, co 25 s `heartbeat`; po reconnect — znowu `register`; po `operation_expired` — znowu `register`.
3. Po `hit`: pokaż alarm (lat/lon/hit_radius/hitId) i przycisk **Potwierdź** → wyślij `ack` z `hitId`.
4. Obsłuż `ack_ok` / `hit_ack` (np. status „potwierdzone przez receiver-1”) i `error`.
5. Wyślij `receiver_location` ze swoją pozycją — w ćwiczeniu **(wymagane)**: przy potwierdzeniu odbioru (`ack`) i/lub po `hit`, żeby serwer i inni odbiorcy mieli dowód, gdzie użytkownik był w chwili trafienia.

Wzorzec w kodzie: `test-client/index.html` (pełna implementacja w jednym pliku).

### Czy jestem w zasięgu (liczy odbiornik)

Serwer nie oznacza trafień jako „w zasięgu” — robi to aplikacja odbiornika na podstawie własnej pozycji:

1. Odbiornik ma swoją lokalizację GPS (i może ją wysyłać jako `receiver_location`).
2. Po `hit` policz odległość (Haversine) między własną pozycją a punktem `lat`/`lon` trafienia.
3. Jeśli `odległość <= hit_radius` (metry) → uznaj, że urządzenie jest w obszarze trafienia; w przeciwnym razie → poza obszarem.
4. `hit_radius` pochodzi z Salvy i oznacza promień obszaru uderzenia/rozrzutu w metrach (nie jest to strefa rażenia z obrażeniami).

---

## 6. Szybki test bez Salvy

```bash
curl -X POST "https://salvahit.bieda.it/salva-hit" \
  -H "Content-Type: application/json" \
  -d "{\"opID\":\"salva-demo\",\"id\":\"salva-trafienie\",\"lat\":52.2297,\"lon\":21.0122,\"hit_radius\":120,\"time\":$(date +%s)}"
# brak odbiornika: {"status":"ignored","reason":"brak aktywnej operacji dla tego opID"}
# z odbiornikiem:  {"status":"ok","delivered":1,"hitId":"hit-..."}
```

Odbiornik można sprawdzić w `test-client/index.html`: wpisz `wss://salvahit.bieda.it`, `opID` np. `salva-demo`, `id` np. `receiver-1`, kliknij **Połącz i zarejestruj**, a potem **Wyślij testowe trafienie**, **Potwierdź** i **Wyślij moją pozycję**.

---

## 7. Pokoje, TTL i pojemność serwera (demo)

### Kto otwiera pokój (operację `opID`)

„Pokój” to po prostu wpis operacji `opID` w rejestrze serwera (w RAM).

- **Pokój otwiera odbiornik (Salva RX)** — pierwszym `register` z `opID` po WebSocket.
- **Salva (nadajnik) NIE otwiera pokoju.** Jej `POST /salva-hit` tylko dorzuca trafienie do istniejącej operacji. Jeśli nikt nie jest zarejestrowany na `opID`, serwer zwraca `{"status":"ignored"}` i trafienie przepada (brak kolejki).
- **Salva nie musi „zakładać pokoju” od nowa.** TTL 120 s nie znaczy, że operacja żyje tylko 2 minuty: odbiornik wysyła `heartbeat` co 25 s i wtedy operacja żyje bezterminowo. Wygasa dopiero 120 s po ostatnim zdarzeniu (`register` / `heartbeat` / trafienie / `ack`) — np. gdy RX się rozłączy lub przestanie odzywać. Wtedy RX dostaje `operation_expired` i ponownie wysyła `register`.
- Po udanym trafieniu Salva otwiera WS jako `observer` (okno 150 s) — tylko do istniejącej operacji, żeby słuchać `hit_ack`. Obserwator nie tworzy pokoju, nie jest liczony w `delivered` i nie podtrzymuje TTL.

Krótko: **RX jest gospodarzem pokoju (rejestruje `opID` + `heartbeat`), Salva tylko strzela do pokoju o danym `opID`.**

### Limity i pojemność (domyślne z `src/config.js`)

| Parametr (env) | Domyślnie | Znaczenie |
|---|---|---|
| `MAX_OPERATIONS` | **1000** | maks. jednoczesnych pokoi (`opID`) |
| `MAX_SOCKETS` | **500** | maks. równoczesnych połączeń WS (odbiorcy + obserwatorzy) |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` | 60 / 60 s | limit trafień na parę `opID:id` |
| `OPERATION_TTL_MS` | 120 s | TTL operacji (odświeżany heartbeatem / `register` / trafieniem / `ack`) |
| `MAX_WS_MESSAGE_BYTES` | 4096 | maks. rozmiar ramki WS |
| `WS_HEARTBEAT_INTERVAL_MS` | 30 s | ping/pong WS |

- Przy 1 odbiorniku na pokój domyślny sufit to ~**500 aktywnych pokoi** (bo tyle jest gniazd WS) i zapas w `MAX_OPERATIONS=1000` na wygasłe/nieaktywne operacje.
- Limity można podnieść zmiennymi środowiskowymi (`MAX_SOCKETS`, `MAX_OPERATIONS` — zakres do 100000). Na VPS z kontenerem `mem_limit: 256m` (Mikrus) kilka tysięcy bezczynnych gniazd WS to kilka–kilkanaście MB pamięci; obciążenie CPU głównie I/O (heartbeaty 25 s, ping/pong 30 s) — **kilkaset–kilka tysięcy równoczesnych odbiorników** jest realne na jednym procesie.
- **Ruch**: odbiornik to ~60 B co 25 s heartbeatu + ping/pong; trafienie to jeden mały POST (JSON) i mały JSON do odbiorników pokoju. Setki bezczynnych telefonów to kilobity/s; szczyty (salwy) są trywialne dla Node.
- **Skalowanie poziome**: stan jest w RAM jednego procesu — kilka replik za load balancerem wymagałoby sticky sessions dla WS lub wspólnego store (np. Redis). Dla demo wystarcza jeden proces; restart = puste pokoje (RX rejestruje się ponownie).

### Publiczny serwer demo

- Jeden serwer (`salvahit.bieda.it`) może obsłużyć wielu użytkowników — każda grupa używa **własnego `opID`**.
- **Brak autoryzacji**: kto zna `opID`, może się zarejestrować, wysłać trafienie / `ack` / `receiver_location`. Do demo stosuj **niezgadywalne `opID`** (np. `misja-7f3k9x`), ustaw `ALLOWED_ORIGINS` (ograniczenie originów WS do domeny aplikacji) i pilnuj limitów `MAX_OPERATIONS`, `MAX_SOCKETS`, `RATE_LIMIT_MAX`.
- **Kolejność dla użytkownika**: najpierw „Połącz” (rejestracja `opID`) w Salva RX, potem strzały z Salvy. Gdy RX nie jest zarejestrowany — trafienie jest `ignored`.
- Protokół nie wymaga zmian, żeby uruchomić demo. Na przyszłość (większy ruch / publiczny dostęp): token misji per `opID`, limit rejestracji po IP, monitoring liczby gniazd/operacji, ewentualnie Redis przy wielu instancjach.

---

## 8. Tworzenie nowej misji po stronie Salva RX — ustalenia (wariant minimalny)

**Decyzja: nie ruszamy `salva-hit-relay`.** Pokój nadal powstaje przez `register` odbiornika; nowa funkcja jest w całości w Salva RX.

### Formularz „Nowa misja” w Salva RX

Osobny formularz obok „Dołącz do operacji” (`opID`):

- **Nazwa misji** (np. „Misja Alfa”) — tylko do wyświetlania i karty/opisu QR; **nie jest kluczem**,
- **Identyfikator urządzenia** (`receiverId`, np. `receiver-tablet-1`) i **label** (np. „Tablet obserwatora”) — jak obecnie,
- **Adres serwera** (`wss://salvahit.bieda.it`) — jak obecnie,
- przycisk **„Utwórz i połącz”**.

### Co robi RX po kliknięciu

1. Generuje lokalnie **losowy `opID`** z kryptograficznego generatora (CSPRNG, nie z czasu!): np. `misja-` + 6–8 znaków z małych liter i cyfr bez dwuznacznych (`abcdefghjkmnpqrstuvwxyz23456789`), np. `misja-7f3k9x2`. Format zgodny z serwerem: `^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$` (wielkość liter ma znaczenie; RX może używać małych).
2. Od razu wysyła po WS `{"type":"register","opID":"misja-7f3k9x2","id":"receiver-1","label":"Tablet obserwatora"}` — staje się gospodarzem pokoju, potem `heartbeat` co 25 s (operacja żyje, dopóki RX bije; bez tego wygasa po 120 s).
3. Pokazuje **`opID` + QR** do udostępnienia:
   - strzelcom (Salva → Ustawienia → Wysyłka: endpoint `https://<serwer>/salva-hit`, `opID`, `id`),
   - innym odbiornikom (Salva RX → „Dołącz do operacji” z tym `opID`).
4. Po reconnect: najpierw `register` z tym samym `opID`; po `operation_expired` też `register`.

### Zasady

- `opID` jest losowy i nieprzewidywalny (CSPRNG), a nie wyliczany z nazwy/czasu; nazwa misji to tylko metadana.
- Serwer nie sprawdza kolizji lokalnie wygenerowanego `opID` (prawdopodobieństwo znikome przy 8 znakach; na demo akceptowalne).
- Brak autoryzacji po stronie relayu (prototyp) — niezgadywalny `opID` jest jedynym „kluczem”; nie publikuj go poza grupą.
- Formularz „Dołącz do operacji” zostaje bez zmian dla strzelców i kolejnych odbiorników.

### Docelowo (poza minimalnym wariantem — do rozważenia później)

- `create` w relayu (`{"type":"create","name":"Misja Alfa"}` lub `POST /salva-hit/rooms`) → serwer generuje unikalny `opID` + sprawdza kolizję + zapisuje nazwę/twórcę/czas (+ opcjonalnie token hosta), limit tworzenia na IP, dłuższy TTL dla misji, backendowe karty QR (`PLAN_PODGLADU.md`).
- WebRTC jako transport: ocenione jako **niepotrzebne** dla obecnego modelu (małe komunikaty tekstowe, jedna strona bezstanowa) — relay WS + POST wystarcza; WebRTC wymagałby sygnalizacji i zwykle TURN, nie działa niezawodnie w tle na mobile.
