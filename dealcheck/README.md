# DealCheck (beta)

Analiza ogłoszeń sprzedaży elektroniki, na start smartfonów. Użytkownik podaje link, treść albo zrzuty ekranu, a dostaje raport z oceną ceny, stanu, kompletności i ryzyka.

## Uruchomienie

Wymagany Node.js 22 lub nowszy. Baza danych jest wbudowana, więc lokalnie nic więcej nie trzeba.

```bash
cd dealcheck
npm install
npm run setup    # tworzy .env.local z losowym sekretem sesji
npm run dev      # http://localhost:3000
```

| Polecenie | Co robi |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm test` | typy, styl kodu, testy jednostkowe i serwerowe |
| `npm run build && npm run test:e2e` | testy całej aplikacji w przeglądarce (wersja produkcyjna, port 3105) |
| `npm run db:generate`, `npm run db:migrate` | nowa migracja po zmianie schematu, migracja zewnętrznego Postgresa |
| `npm run credits:grant -- adres@example.com 5` | przyznanie analiz testerowi bety |

Testy na prawdziwym Postgresie: po migracji uruchom `DATABASE_URL=… npm test` albo `E2E_DATABASE_URL=… npm run test:e2e`. Używaj osobnej, pustej bazy.

## Co wymaga konfiguracji

Opis zmiennych jest w `.env.example`. Aplikacja działa bez nich, a brakujące funkcje są w interfejsie oznaczone jako nieaktywne.

| Funkcja | Zmienne lub decyzja | Bez tego |
| --- | --- | --- |
| Baza produkcyjna (Supabase lub inny Postgres) | `DATABASE_URL` | wbudowana baza w `.data`, tylko dla jednego procesu |
| Model językowy: asystent i odczyt zrzutów | `ANTHROPIC_API_KEY` i `ANTHROPIC_MODEL` | asystent odpowiada z reguł, zrzuty czyta lokalny OCR |
| Ceny z eBay | `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` | źródło nieaktywne |
| Ceny z Allegro | `ALLEGRO_CLIENT_ID`, `ALLEGRO_CLIENT_SECRET` oraz weryfikacja aplikacji przez Allegro | źródło nieaktywne |
| Pobieranie ogłoszeń z portali | zgoda portalu, potem `DEALCHECK_ALLOWED_PORTALS` | prosimy o treść lub zrzuty |
| Płatności | wybór operatora i implementacja `PaymentProvider` w `src/server/billing.ts` | pakietów nie można kupić |
| Potwierdzanie adresu i reset hasła | dostawca e-mail podłączony w `src/server/auth.ts` | funkcje niedostępne |

Kursy NBP sprawdzono na żywym API. Integracje z eBay, Allegro i modelem językowym są napisane, ale bez kluczy nie były sprawdzone na żywych usługach.

## Wdrożenie

1. Utwórz bazę Postgres. W Supabase skopiuj adres z Connect > Transaction pooler.
2. Uruchom `DATABASE_URL=… npm run db:migrate`. Migracja włącza RLS bez polityk, więc publiczne API Supabase nie zobaczy tabel.
3. Na hostingu ustaw katalog główny `dealcheck` oraz zmienne `DATABASE_URL`, `BETTER_AUTH_SECRET` (co najmniej 32 losowe znaki) i `BETTER_AUTH_URL` (publiczny adres z https).
4. Zbuduj: `npm run build`, uruchom: `npm start`.

Limity zapytań gości korzystają z nagłówka `x-forwarded-for`. Serwer musi stać za proxy, które sam go ustawia.

## Architektura

```
src/core         silnik: katalog, odczyt treści, ryzyka, rynek, punktacja, raport. Czysty TypeScript.
src/server       baza, sesje, księga analiz, pobieranie stron, źródła cen, model językowy
src/app/api      cienkie endpointy: pochodzenie, sesja, walidacja, błędy
src/app          strony: publiczne w (site), aplikacja w app
src/components   interfejs
src/interaction  wspólny silnik reakcji na kursor
```

- **Nowa kategoria produktów**: katalog o kształcie `Device` i reguły ryzyka w `src/core`.
- **Nowe źródło cen**: obiekt `MarketProvider` w `src/server/market/providers.ts`. Tylko oficjalne API.
- **Limity**: saldo to suma wpisów w `credit_ledger`. Zapis raportu i pobranie analizy dzieją się w jednej transakcji.
- **Pobieranie stron**: `src/server/sources` sprawdza listę portali, `robots.txt` i adresy prywatne (ochrona przed SSRF).
- **Reakcje na kursor**: komponenty `Glass`, `Button`, `GlideNav`, `Segmented` i hak `usePointerLight`. Jedna pętla rAF, wyłączona przy ograniczonym ruchu.

Zasady punktacji: [docs/SCORING.md](docs/SCORING.md).

## Znane ograniczenia

- Parametry modeli w `src/core/catalog.ts` wymagają sprawdzenia ze specyfikacjami producentów. Raport oznacza je jako wersję beta.
- Watchlist odświeża się ręcznie. Nie ma zadania w tle.
- Zdjęcia telefonu są zapisywane przy raporcie, ale nie wpływają na ocenę.
- Załączniki leżą w bazie. Przy większym ruchu warto przenieść je do magazynu plików.
- Przykładowe raporty (`src/core/demo.ts`) mają wymyślone ceny i zawsze są tak podpisane.
- Zdjęcie biura w `public/scene` wygenerowano modelem graficznym.
