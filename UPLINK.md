# Salva — wysyłka punktu trafienia do GPS Relay (`Node_GPS_Relay`)

Dokument roboczy: co już działa, co wysyłamy, czego brakuje i co trzeba ustalić przed rozwojem integracji. Stan kodu: **Salva 0.29.0** (commit `4d86cca`).

> **Aktualizacja (0.32.0):** po przyjętym trafieniu (`ok` + `hitId`) Salva otwiera na **150 s** połączenie WebSocket do tego samego serwera jako **obserwator** (`{"type":"register","opID":...,"role":"observer"}`) i nasłuchuje `hit_ack` — pokazuje `hitId`, potwierdzenia w dzienniku wysyłek oraz liczniki w panelu Ostrzał: „Trafienia potwierdzone: X / Y” i „Potwierdzenia odbioru: N”. Relay musi mieć rolę `observer` (redeploy). Salva nadal nie wysyła trafień przez WSS — tylko GET.
>
> **Aktualizacja (0.31.0):** Salva wysyła już nowy protokół **Salva Hit Relay** (`salva-hit-relay/`): `GET /salva-hit?opID=<opID>&id=<trackerId>&lat=<lat>&lon=<lon>&hit_radius=<m>&time=<epoch s>`, czyta odpowiedź (`ok`/`ignored`/błąd) i pokazuje `delivered` w dzienniku. `hit_radius` = promień obszaru uderzenia/rozrzutu (`SalvoResult.radiusM`, metry). Konfiguracja: Ustawienia → Wysyłka (endpoint, `opID`, `id`). Szczegóły serwera: `salva-hit-relay/README.md`. Poniższe sekcje opisują wcześniejszy prototyp `/osmand` (historycznie).

## Gdzie w Salvie widać potwierdzenia (0.32.0)

Potwierdzenie (`hit_ack` od odbiornika) **nie jest popupem** — pojawia się na żywo (gdy Salva ma otwarte okno nasłuchu) w dwóch miejscach:

1. **Panel „Ostrzał” → karta „Ostatni ostrzał”** (sekcja wyników ostatniej salwy, pod wierszem „Wysyłka”):
   - **„Trafienia potwierdzone”** — `X / Y` (potwierdzone / wysłane przyjęte przez serwer; zielone, gdy `X > 0`),
   - **„Potwierdzenia odbioru”** — `N` (łączna liczba potwierdzeń, unikalnych odbiorników; zielone, gdy `N > 0`).
   Wiersze są widoczne, gdy istnieje ostatni ostrzał (po strzale).
2. **Moduł „Rejestr trafień” (osobna szuflada na lewym pasku od 0.36.0; wcześniej karta w panelu Ostrzał)** — tabela przyjętych przez serwer trafień: **Czas**, **Punkt (lat, lon)**, **Promień (m)**, **Delivered**, **hitId**, **Potwierdzenia** (`receiverId (label): status` lub `—`). Aktualizuje się na żywo po `hit_ack`; obejmuje do 100 ostatnich wpisów dziennika; w tytule karty licznik `Rejestr trafień (N)`.
3. **Ustawienia → Wysyłka → „Dziennik wysyłek”** — każdy wpis pokazuje:
   - status (`Wysłano` / `Zignorowano (brak odbiornika)` / `Błąd wysyłki`),
   - `hitId: hit-...` (gdy serwer przyjął trafienie),
   - `Potwierdzenia: receiver-1 (Tablet testowy): acknowledged` albo `Potwierdzenia: brak potwierdzeń`.

Zasady:
- Nasłuch trwa **150 s od ostatniego przyjętego trafienia** (TTL operacji na serwerze 120 s + zapas); kolejne trafienie w oknie przedłuża okno. Po 150 s bez trafień Salva zamyka połączenie WS i późniejsze `ack` nie jest już odbierany.
- Salva łączy się jako `observer` (`{"type":"register","opID":"...","role":"observer"}`) — nie jest liczona w `delivered`, nie tworzy operacji i nie podtrzymuje TTL.
- Potwierdzenia i `hitId` są zapisywane w `salva.uplink.log.v1` (ostatnie 100 wpisów dziennika od 0.33.0); rejestr trafień i liczniki w panelu Ostrzał są liczone z tego dziennika (filtrują wpisy ze statusem `Wysłano` i `hitId`).
- Odbiornik musi wysłać `ack` w tym oknie; jeśli serwer nie ma aktywnej operacji (wygasła / restart), `hit_ack` nie dotrze.

## 1. Cel

Po zakończeniu animacji pocisku (wizualne uderzenie w wylosowany punkt) Salva ma wysłać do serwera relay zapytanie HTTP, a serwer ma przekazać informację do aplikacji mobilnej. Dziś przesyłany jest tylko **punkt trafienia**; docelowo chcemy też przekazywać **promień uderzenia / rażenia**, żeby aplikacja mobilna mogła zaznaczyć obszar bez przeliczania typu amunicji po swojej stronie.

## 2. Co już działa (wdrożone w 0.29.0)

### Przepływ

```
Salva (PWA)
  └─ completeFlight() / natychmiast przy animacji OFF
       └─ useUplinkStore.submitSalvo({ lat, lon, mgrs, wgs84, at })
            └─ platform.uplink.send(payload, config)  [src/lib/platform/web.ts]
                 └─ fetch(GET <endpoint>?id=<trackerId>&lat=..&lon=..&time=..,
                          { mode: 'no-cors', cache: 'no-store', credentials: 'omit' })
                      └─ Node_GPS_Relay  GET /osmand
                           └─ WebSocket { type: "position", tracker, lat, lon, timestamp, source: "osmand" }
                                └─ aplikacja mobilna (zarejestrowana operacja + tracker)
```

- Wysyłka następuje **dokładnie w chwili uderzenia**: `ballistic/store.ts` woła `submitSalvo` w `completeFlight()` (koniec animacji) oraz od razu w `fire()`, gdy animacja jest wyłączona. Wyjście z trybu Ostrzał w trakcie lotu anuluje strzał — nic nie jest wysyłane.
- Konfiguracja: **Ustawienia → Wysyłka** — endpoint GET (np. `https://horizongps.bieda.it/osmand`) i kod trackera `id` (np. `salva-trafienie`), zapis w `salva.uplink.config.v1`. Dziennik wysyłek w `salva.uplink.log.v1`.

### Obecne zapytanie GET

```
GET <endpoint>?id=<trackerId>&lat=<lat>&lon=<lon>&time=<epoch s>
```

| Parametr | Źródło w Salva | Format |
|---|---|---|
| `id` | `config.trackerId` | lowercase, `^[a-z0-9][a-z0-9._:-]*$`, max 64 znaki |
| `lat` | `payload.lat` (punkt trafienia) | stopnie dziesiętne, 6 miejsc po kropce |
| `lon` | `payload.lon` (punkt trafienia) | stopnie dziesiętne, 6 miejsc po kropce |
| `time` | `payload.at` (chwila uderzenia) | epoch w sekundach (`Math.floor(at / 1000)`) |

- **Nie wysyłamy** `alt`, `speed`, `bearing`, `batt` ani żadnych nagłówków (serwer ich nie wymaga; własne nagłówki wywołałyby preflight `OPTIONS`, na który serwer zwraca 405).
- `mode: 'no-cors'` jest konieczny, bo `Node_GPS_Relay` nie wysyła nagłówków CORS. Żądanie dochodzi do serwera, ale odpowiedź jest nieprzejrzysta — dlatego dziennik pokazuje „Wysłano GET /osmand (bez odczytu odpowiedzi — CORS)”, a nie kod HTTP.

### Co robi serwer (`Node_GPS_Relay`)

- Jeden endpoint `GET /osmand` (ścieżka sztywna, konfig `osmandPath`). Wymagane: `id`, `lat`, `lon`, `time`/`timestamp`; waliduje zakresy i odrzuca `lat=0&lon=0`, czasy starsze niż 24 h i > 5 min w przyszłość.
- `id` musi należeć do aktywnej operacji zarejestrowanej przez WebSocket przez aplikację mobilną (`register` z `trackers: [{ code, label }]`). Bez tego serwer odpowiada `200 {"status":"ignored"}` i punkt **przepada** (brak kolejki!).
- Po sukcesie serwer rozsyła po WS do gniazd operacji:
  `{ "type":"position", "operation", "group", "user", "tracker", "label", "lat", "lon", "alt", "speed", "bearing", "battery", "timestamp", "receivedAt", "source":"osmand" }`.
- **Nieznane parametry zapytania są po cichu ignorowane** — dziś serwer nie przyjmuje i nie przekazuje żadnego promienia ani typu wsparcia.
- Ograniczenia: rate limit 60 żądań/min na `id`; TTL operacji 120 s (odświeżany heartbeat'em aplikacji mobilnej lub każdym poprawnym pakietem); stan rejestru tylko w RAM.

### Zweryfikowane end-to-end

Lokalny `Node_GPS_Relay` (`node src/server.js`, port 3000) + klient WS zarejestrowany na `salva-trafienie`; strzał moździerzem 600 m (animacja 3,3 s):

- w trakcie lotu: brak żądania,
- po uderzeniu: `{"tracker":"salva-trafienie","lat":52.235007,"lon":21.012883,"source":"osmand"}` oraz wpis w dzienniku Salva ze statusem `sent`.

## 3. Czego brakuje — co chcemy wysyłać

Dziś punkt trafienia jest „gołym” punktem. Aplikacja mobilna nie wie, **jak duży obszar** wokół niego zaznaczyć ani **jakiego rodzaju** był ostrzał. Zamiast mnożyć typy amunicji/środków ogniowych po stronie serwera i telefonu, chcemy wysyłać **promień uderzenia** (metry) — to on ma nieść informację o zasięgu/rodzaju efektu.

### Propozycja parametrów (do ustalenia)

| Parametr | Znaczenie | Format / uwagi |
|---|---|---|
| `radius` (roboczo; alternatywy: `impactRadius`, `radiusM`) | promień obszaru wokół punktu trafienia (m) | liczba, np. `122.5` lub zaokrąglona do 1 m; jednostka metry |
| `type` / `ammo` (opcjonalnie) | typ wsparcia (`mortar` / `artillery` / `rocket`) | tylko jeśli potrzebny do etykiety/ikony; jeśli wystarczy promień — pomijamy |

- **Nazwa i znaczenie promienia wymagają decyzji** (patrz sekcja 5):
  - czy to **promień obszaru rozrzutu** (obecne `SalvoResult.radiusM` = odległość × współczynnik środka ogniowego, np. moździerz 3,5%, artyleria 2,5%, rakiety 2,0%),
  - czy **stały promień rażenia amunicji** zależny tylko od typu środka (nowa mapa w `fireSupport.ts`),
  - czy wysyłać oba (np. `radius` = rażenie, `dispersion` = rozrzut).
- Punkt trafienia w Salva jest już wylosowany w obszarze rozrzutu; `SalvoResult` ma `radiusM` oraz `fireSupport`. Nic nie stoi na przeszkodzie, by wysłać je razem z `lat`/`lon`/`time`.

### Co trzeba zmienić, żeby promień dotarł do aplikacji mobilnej

1. **`Node_GPS_Relay`** — dodać odczyt i walidację nowego parametru (np. `radius`) w `src/core/normalizer.js` oraz przekazywanie go w komunikacie WS `position` w `src/http/osmand.js` / `src/websocket/hub.js` (np. pole `radius` lub `impactRadius`; obecnie WS ma tylko `lat`, `lon`, `alt`, `speed`, `bearing`, `battery`). Bez zmiany serwera parametr `radius=` zostanie zignorowany i nie dotrze do telefonu.
2. **Aplikacja mobilna** — odczytać nowe pole z komunikatu WS i narysować okrąg/obszar wokół `lat/lon` (zgodnie z ustaloną nazwą pola i jednostką).
3. **Salva** — po ustaleniu nazwy i znaczenia: dodać pole do `UplinkRequest` (`src/lib/platform/ports.ts`), `buildUplinkUrl` / `web.ts`, wywołanie w `ballistic/store.ts` (`completeFlight` i `fire` przy animacji OFF) oraz — jeśli promień ma być widoczny w konfiguracji — ewentualnie pole w Ustawieniach → Wysyłka.

## 4. Otwarte pytania / decyzje

1. **Czym jest „promień uderzenia”**: obszar rozrzutu (`salvo.radiusM`, zależy od odległości i środka), promień rażenia amunicji (stały per środek), czy maksimum/zestaw obu?
2. **Jednostka i precyzja**: metry całkowite czy z jednym miejscem po kropce? Zakres walidacji na serwerze (np. 0–5000 m)?
3. **Nazwa parametru i pola WS**: `radius`, `radiusM`, `impactRadius`? Spójnie w GET i w komunikacie `position`.
4. **Czy wysyłać też typ wsparcia** (`fireSupport`: `mortar`/`artillery`/`rocket`) jako opcjonalny parametr/etykietę, czy wystarczy sam promień?
5. **Rozróżnienie trafienia od zwykłej telemetrii**: dziś wszystko idzie jako `type: "position"` z `source: "osmand"`; czy trafienia mają mieć osobny `id`/`label` (np. `salva-trafienie`), osobny typ komunikatu czy pole `kind`?
6. **Kolejkowanie / niezawodność**: relay nie kolejkuje — czy w prototypie akceptujemy „ignored”, gdy telefon nie jest podłączony, czy dodajemy retry/kolejkę po stronie serwera? (Uwaga na rate limit 60/min i `id` liczone globalnie.)
7. **CORS / HTTPS**: czy serwer ma dostać CORS i obsługę `OPTIONS`, żeby Salva mogła czytać odpowiedź (status `ok`/`ignored`/błąd) i pokazywać w dzienniku faktyczny wynik? Dziś `no-cors` wysyła „w ciemno”.
8. **Bezpieczeństwo**: brak auth na `/osmand`; czy dodajemy token/klucz (np. nagłówek lub parametr), jeśli serwer ma być publiczny?
9. **Rate limit / TTL**: czy promień i trafienia mają osobny limit; czy TTL 120 s wystarcza przy rzadkich strzałach (heartbeat telefonu utrzymuje operację)?

## 5. Obecny stan w kodzie Salva (mapa zmian)

| Plik | Rola |
|---|---|
| `src/lib/platform/ports.ts` | `UplinkRequest` (`lat`, `lon`, `mgrs`, `wgs84`, `at` — tu dojdzie promień), `UplinkEndpointConfig` (`endpoint`, `trackerId`), `UplinkPort` |
| `src/lib/platform/web.ts` | `buildUplinkUrl()` + `webUplink.send()` — faktyczny `fetch` GET (`no-cors`) |
| `src/lib/contracts/uplink.ts` | store konfiguracji i dziennika (`salva.uplink.config.v1`, `salva.uplink.log.v1`) |
| `src/modules/ballistic/store.ts` | wywołanie `submitSalvo` w `completeFlight()` i w `fire()` (animacja OFF); źródło `radiusM` i `fireSupport` w `SalvoResult` |
| `src/modules/settings/UplinkSettingsCategory.tsx` | UI: endpoint + kod trackera + dziennik |

## 6. Szybki test lokalny (bez zmian w serwerze)

```bash
# 1. Serwer relay
cd O:\OPENCODE-CODEBASE\Node_GPS_Relay
npm start                      # http://127.0.0.1:3000

# 2. Klient WS (test-client/index.html lub własny): połącz z ws://127.0.0.1:3000,
#    zarejestruj operację z trackerem { code: "salva-trafienie", label: "Trafienie Salva" }

# 3. Salva → Ustawienia → Wysyłka:
#    endpoint: http://127.0.0.1:3000/osmand
#    kod trackera: salva-trafienie
#    zapisz, wykonaj strzał (animacja dojdzie do końca)

# 4. Smoke test samego GET (bez rejestracji → ignored):
curl "http://127.0.0.1:3000/osmand?id=salva-trafienie&lat=52.23&lon=21.01&time=$(date +%s)"
```

Dla urządzenia w LAN ustaw serwerowi `HOST=0.0.0.0`; produkcyjnie używaj HTTPS (Caddy przed relayem) i endpointu `https://<domena>/osmand`.
