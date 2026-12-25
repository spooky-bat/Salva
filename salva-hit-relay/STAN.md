# Salva Hit Relay — stan bieżący (jedno źródło prawdy)

Ostatnia aktualizacja: 2026-12-19 (Salva 0.40.0: hit counter + rejestr trafień w osobnej szufladzie, pływający „Ostatni ostrzał”, generator QR, splash z przełącznikiem; relay: rola `observer` + hitId/ack/location).

Ten plik mówi **co już działa, czego jeszcze nie ma i co planujemy**. Po każdej zmianie w protokole/kliencie aktualizuj ten plik razem z `README.md` i `JAK_TO_DZIALA.md`.

## Co działa

| Element | Stan | Gdzie opisane |
|---|---|---|
| Salva wysyła trafienie `POST /salva-hit` (JSON: `opID`, `id`, `lat`, `lon`, `hit_radius`, `time`) po uderzeniu pocisku | ✅ działa | `../UPLINK.md`, `JAK_TO_DZIALA.md` |
| Salva czyta odpowiedź: `ok` + `delivered` + `hitId`, `ignored`, błędy HTTP/sieci | ✅ działa | `JAK_TO_DZIALA.md` |
| `hit_radius` = `SalvoResult.radiusM` (promień obszaru uderzenia/rozrzutu, m) | ✅ działa | `JAK_TO_DZIALA.md` |
| Serwer HTTP + WebSocket na jednym porcie, CORS, brak kolejki, TTL 120 s, rate limit | ✅ działa | `README.md` |
| Odbiór trafień przez odbiornik: `register` (opID, opcjonalnie `id`/`label`) + `heartbeat` → `hit` z `hitId` | ✅ działa | `JAK_TO_DZIALA.md` |
| Potwierdzanie alarmu: `ack` (hitId) → `ack_ok` + `hit_ack` (z `ackCount`) | ✅ działa | `JAK_TO_DZIALA.md` |
| Raport pozycji odbiornika: `receiver_location` zapisywane i rozsyłane (w ćwiczeniu wymagane — potwierdza, że urządzenie było w zasięgu) | ✅ działa | `JAK_TO_DZIALA.md` |
| Potwierdzenie odbioru: tylko jedno kliknięcie „POTWIERDŹ ODBIÓR” (`ack`, `status: "acknowledged"`); wyłączenie alarmu nie jest raportowane | ✅ działa | `JAK_TO_DZIALA.md` |
| Strona testowa odbiornika (`test-client/index.html`): register, hit, Potwierdź, pozycja | ✅ działa | `README.md` |
| Wdrożenie na Mikrusie (`salvahit.bieda.it`, port 40258, bez Caddy) | ✅ działa | `README.md` |
| Strzał z Salvy przez Internet do odbiornika WS (`https://salvahit.bieda.it/salva-hit` → `wss://salvahit.bieda.it`) | ✅ zweryfikowane 2026-12-19 (Salva 0.31.0, `delivered: 1`, odbiornik dostał `hit`) | ten plik |
| Alarm na fizycznym telefonie przez Internet (apka odbiornika zarejestrowana na `salva-demo` + `wss://salvahit.bieda.it`) | ✅ zweryfikowane 2026-12-19: trafienie poza pozycją → „poza zasięgiem”; trafienie w pozycję (53.0171, 18.6210, r=150 m) → alarm „w zasięgu” | ten plik |
| Serwer: rola `observer` w WS (`register` z `role: "observer"`) — nasłuch `hit_ack`, nie liczony w `delivered`, nie tworzy/podtrzymuje operacji | ✅ działa lokalnie (test 10/10); **wymaga redeployu na Mikrusie** | `README.md`, `JAK_TO_DZIALA.md` |
| Salva: hit counter — po trafieniu Salva słucha `hit_ack` (obserwator 150 s); potwierdzenia widać w **panel „Ostrzał” → karta „Ostatni ostrzał”** (wiersze „Trafienia potwierdzone: X / Y”, „Potwierdzenia odbioru: N”) w **osobnej szufladzie „Rejestr trafień”** (moduł `hits` od 0.36.0; wcześniej karta w panelu Ostrzał — czas, punkt, promień, delivered, hitId, potwierdzenia, do 100 wpisów) oraz w **Ustawienia → Wysyłka → „Dziennik wysyłek”** (`hitId` + `Potwierdzenia: receiverId (label): status`); brak popupu | ✅ działa lokalnie (0.33.0); **wymaga deployu PWA (Vercel) i redeployu relay** | `../UPLINK.md` (sekcja „Gdzie w Salvie widać potwierdzenia”), `../CHANGELOG.md` |

> **Stan wdrożenia (2026-12-19, po redeployu w Portainerze):** działa build z `hitId`/`ack`/`receiver_location` — zweryfikowane zdalnie na `wss://salvahit.bieda.it`: `registered` z `id`/`label`, `hit` z `hitId`, HTTP `ok` z `hitId` + `delivered`, `ack` → `ack_ok` + `hit_ack` (`ackCount: 1`, `status: "acknowledged"`), `receiver_location` zwrócone z `timestamp`/`receivedAt`.
> **Do wdrożenia dla hit countera (0.32.0):** (1) redeploy stacka w Portainerze (rola `observer` w `hub.js`/`protocol.js`), (2) deploy Salvy na Vercelu (PWA 0.32.0 — wysyłka + nasłuch `hit_ack` + liczniki).

## Czego jeszcze nie ma (świadome braki)

1. **Salva widzi potwierdzenia tylko przez okno 150 s po trafieniu (0.32.0) i tylko w dzienniku/licznikach** — bez historii po zamknięciu przeglądarki poza ostatnimi 30 wpisami dziennika, bez widoku „kto jest online” i bez podglądu z serwera. Po restarcie serwera / wygaśnięciu operacji `hit_ack` przepada.
2. **Brak widoku zbiorczego na serwerze.** Nie ma panelu/endpointu pokazującego: aktywne `opID`, kto jest online (`receiverId`/`label`), które trafienia są potwierdzone, kto i kiedy potwierdził, gdzie są odbiorniki. Dane są w RAM (`operations.js`), widoczne tylko w logach i przez `registry.listReceivers()`/`getHit()` w testach.
3. **Brak autoryzacji.** Każdy znający `opID` może się zarejestrować, wysłać `ack`/`receiver_location` lub trafienie. Prototyp — do zamkniętej sieci/znajomych.
4. **Brak trwałości.** Restart kontenera = pusty rejestr (operacje, trafienia, potwierdzenia, pozycje). Odbiorniki muszą się ponownie zarejestrować (i tak robią po reconnect).
5. **Brak kolejkowania i ponowień alarmu.** Gdy nikt nie czeka na `opID`, trafienie przepada (`ignored`). Serwer nie ponawia alarmu, dopóki nie przyjdzie `ack`.
6. **Brak wersjonowania relay w `package.json`** — nadal `0.1.0`; zmiany śledzimy commitami w `Salva` (docelowo podbić wersję).
7. **Serwer nie liczy „w zasięgu / poza zasięgiem”.** `hit` ma `lat`, `lon`, `hit_radius` (metry), a `receiver_location` ma pozycję odbiornika — odbiornik może sam policzyć odległość (Haversine) i porównać z `hit_radius`. Serwer dziś tylko przekazuje dane; ewentualna flaga per odbiornik to rozszerzenie do ustalenia.

## Decyzje projektowe (ustalone)

- **Salva (terminal ostrzału) wysyła trafienia przez HTTP POST `/salva-hit` (JSON)** — bezstanowo. Nie utrzymuje stałego WS i nie wysyła nic przez WS; po przyjętym trafieniu otwiera **tylko na okno 150 s** połączenie WS jako `observer` (nasłuch `hit_ack` do licznika potwierdzeń). Przełączanie Salvy na WSS jako nadawcę odrzucone (zysk minimalny, koszt: reconnect w tle na telefonie, nowy typ komunikatu, walidacja).
- **Odbiornik musi nasłuchiwać ciągle** — stałe połączenie WS, `heartbeat` co 25 s (TTL operacji 120 s), automatyczny reconnect i ponowny `register`, alarm lokalnie liczony z `hit_radius` + własnej pozycji.
- **`ack` tylko na potwierdzenie odbioru** (`status: "acknowledged"`); wyłączenie alarmu nie jest raportowane.
- **`receiver_location` w ćwiczeniu wymagane** — pozycja odbiornika (dowód, że urządzenie było w zasięgu); nie opcjonalny opt-in per alarm.
- **Tworzenie nowej misji po stronie Salva RX (wariant minimalny, 2026-12-21)** — bez zmian w relayu: RX ma formularz „Nowa misja” (nazwa misji jako metadana), generuje lokalnie losowy `opID` z CSPRNG (np. `misja-` + 8 znaków), rejestruje się nim jako gospodarz pokoju i udostępnia `opID`/QR strzelcom i innym odbiornikom. Szczegóły i późniejszy `create` w relayu: `JAK_TO_DZIALA.md` sekcja 8.
- **WebRTC jako transport — odrzucone/niepotrzebne** dla obecnego modelu (małe komunikaty tekstowe, Salva bezstanowa); zostaje HTTP POST + WS relay. Wracać tylko przy streamingu audio/wideo lub dużych danych P2P.
- **Karty QR użytkowników przy backendzie misji** — docelowo serwer zarządzający misją wydaje każdemu użytkownikowi kartę z kodem QR (konfiguracja dla Salva RX wg `FORMATY_QR.md`), a skanowanie w Salva RX wypełnia formularz urządzenia; szczegóły w `PLAN_PODGLADU.md` (sekcja „Karty QR użytkowników”). Generator QR w Salvie (Ustawienia → Kod QR, 0.35.0) obsługuje wersję ad hoc.

## Co planujemy / propozycje (do decyzji)

> **Backend odczytu ostrzałów i trafień („centrum operacji”)** — pełny plan w **[PLAN_PODGLADU.md](./PLAN_PODGLADU.md)** (status: plan, nierozpoczęte): SQLite, API z tokenem, strona admin, wyliczanie „trafiony/poza/nieznana pozycja” z `hit` + `receiver_location`.

- ~~**Salva widzi potwierdzenia**~~ → zrobione w 0.32.0 (opcja A: obserwator WS + `hit_ack`, licznik w panelu Ostrzał i dzienniku).
- **Podgląd operacji** — `GET /salva-hit/operations` (zabezpieczony tokenem) lub minimalistyczna strona „nasłuch” (jak `test-client`) pokazująca online odbiorniki, trafienia, potwierdzenia i pozycje.
- **Ponawianie alarmu** do czasu `ack` (np. co 15 s przez TTL okna).
- **Autoryzacja** (wspólny token/klucz per `opID`) — jeśli relay ma wyjść poza zaufane grono.

## Zasada utrzymania dokumentacji

- `STAN.md` (ten plik) — stan i braki, aktualizowany przy każdej zmianie.
- `JAK_TO_DZIALA.md` — opis „po ludzku” dla ludzi i agentów odbiornika (protokół po stronie odbiorcy).
- `README.md` — pełna specyfikacja techniczna, wdrożenie, konfiguracja.
- `../UPLINK.md` — strona Salvy (co i kiedy wysyła PWA).
