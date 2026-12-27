# Trening Wojtka: apka iOS (Capacitor)

Natywna apka z tego samego kodu co PWA w katalogu głównym repo. PWA (GitHub Pages) działa bez zmian.

## Jak to działa

- `scripts/copy-web.mjs` kopiuje `index.html`, `exercises.json`, ikony i `v/` (tylko wizualizacje) do `www/` i dokleja `native/native.js`.
- `native/native.js` działa tylko w apce: kopia danych w natywnym magazynie (Preferences) i ekran, który nie gaśnie.
- Puls z Apple Watcha: po treningu `native.js` czyta tętno ze Zdrowia (wtyczka `@capgo/capacitor-health`) z czasu od otwarcia odtwarzacza do ekranu „Trening zaliczony” i pokazuje średni, maksymalny puls i strefy (HRmax = 220 − wiek z profilu, domyślnie 14 lat). Podsumowania zapisuje lokalnie w `trening-wojtka-hr` (kopia w Preferences), bez zmian w danych PWA. Uprawnienie HealthKit: `ios/App/App/App.entitlements`.
- Projekt Xcode: `ios/App/App.xcodeproj` (Capacitor 9, Swift Package Manager, iOS 16+). Bundle ID: `pl.wuwi.trening`.
- Klipy trenera **nie** są w repo ani w paczce dla Apple. Import z Plików dojdzie w etapie 2.

## Budowanie

Automatycznie w GitHub Actions (`.github/workflows/ios.yml`):

- każda zmiana: kompilacja na symulator, bez podpisu;
- ręcznie: Actions → iOS (Capacitor) → Run workflow → zaznacz „Wyślij wersję do TestFlight”.

Lokalnie na Macu (Node 24+, Xcode 26+):

```
cd app-ios && npm ci && npm run sync && npx cap open ios
```

## Sekrety do TestFlight (po aktywacji konta Apple Developer)

1. App Store Connect → Apki → „+” → nowa apka: platforma iOS, nazwa, język polski, bundle ID `pl.wuwi.trening` (zarejestruj go w Certificates, Identifiers & Profiles, jeśli nie ma go na liście).
2. App Store Connect → Użytkownicy i dostęp → Integracje → Klucze API App Store Connect → nowy klucz z rolą **Admin** (potrzebna do automatycznego podpisywania w chmurze). Pobierz plik `.p8` (da się tylko raz).
3. GitHub → repo → Settings → Secrets and variables → Actions → New repository secret:
   - `ASC_KEY_ID`: Key ID klucza,
   - `ASC_ISSUER_ID`: Issuer ID (nad listą kluczy),
   - `ASC_KEY_P8`: cała zawartość pliku `.p8`,
   - `APPLE_TEAM_ID`: Team ID (developer.apple.com → Membership).
4. Uruchom workflow z opcją TestFlight. Po kilkunastu minutach wersja pojawi się w TestFlight.
