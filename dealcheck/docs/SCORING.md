# Punktacja, wersja silnika 1.1

Źródłem prawdy jest `src/core/scoring.ts`. Zmieniając reguły, podnieś `ENGINE_VERSION`: zapisane raporty pamiętają wersję, która je policzyła. Skróconą wersję dla użytkowników pokazuje `/metodologia`.

Trzy zasady:

1. Brak informacji to nie dowód problemu. `null` znaczy „nie wiadomo” i nigdy nie jest liczony jak „nie”.
2. Bez danych nie ma oceny. Wynik `null` ma szary kolor.
3. Każda ocena niesie listę powodów z punktami.

## Przeczenia w treści

Przeczenie działa w obrębie jednego członu zdania (`findHits` w `src/core/text.ts`). Przez przecinek lub „i” przechodzi tylko w wyliczeniu, które poznajemy po dopełniaczu: „bez pudełka, ładowarki” znaczy brak obu, a „bez pudełka, ładowarka w zestawie” znaczy, że ładowarka jest. „Nie wiem, czy…” daje brak danych. Prawdziwe przypadki dopisuj do `tests/unit/listings.test.ts`.

„Używany” bez opisu stanu nie daje oceny stanu, tylko wyłącza z porównania oferty nowe i uszkodzone.

## DealCheck Score

Średnia ważona: cena 40%, bezpieczeństwo (100 − ryzyko) 25%, stan 20%, kompletność 15%. Gdy brakuje składnika, wagi pozostałych rosną proporcjonalnie.

Oceny nie ma, gdy Confidence Score jest niższy niż 35, nie da się ocenić ryzyka albo nie znamy ani ceny z porównaniem, ani stanu.

| Sytuacja | Najwyższy możliwy wynik |
| --- | --- |
| brak porównania cen (ocena częściowa) | 69 |
| poważny sygnał ryzyka | 64 |
| krytyczny sygnał ryzyka | 35 |

Kolory: zielony od 70, żółty od 45, niżej czerwony, bez oceny szary. Dla ryzyka zielony do 30, żółty do 60.

## Price Score

Punkt odniesienia to mediana co najmniej 3 ofert tego samego modelu, z tą samą pamięcią, z tej samej grupy stanu (nowe, używane, uszkodzone) i nie starszych niż 90 dni. Oferty odległe od mediany o ponad 45% odpadają.

Cena równa medianie daje 60 punktów. Każdy procent taniej dodaje 2 punkty, każdy procent drożej odejmuje 1,5. Cena niższa o ponad 35% nie jest nagradzana: wynik zatrzymuje się na 60, a do ryzyka trafia sygnał.

## Condition Score

Punkt wyjścia: nowy 100, jak nowy 90, dobry 75, widoczne ślady 55, uszkodzony 20.
Bateria: 85–89% −4, 80–84% −10, poniżej 80% −20. Naprawa −8. Usterki z treści: biometria −20, kontakt z cieczą −25, nieoryginalne części −8, inna usterka −12, sprzedaż na części −40.

## Completeness Score

Suma wag podanych informacji: cena 15, stan 15, model 10, pamięć 10, bateria 10, blokada konta 10, co najmniej 4 zdjęcia 10, opis od 120 znaków 10, dowód zakupu lub gwarancja 5, zestaw 5. Informacja „nie ma pudełka” też się liczy, bo ogłoszenie na nią odpowiada.

## Risk Score

Niżej = lepiej. Start od niewielkiego ryzyka bazowego. Sygnały łączą się jak niezależne zdarzenia: krytyczny 0,7, poważny 0,4, średni 0,2, drobny 0,08. Odbiór osobisty, dowód zakupu i gwarancja zmniejszają wynik po 10% każde. Sygnał z treści zawsze pokazuje cytat. Reguły: `src/core/risks.ts`.

## Confidence Score

Jakość danych, a nie oferty: model w katalogu 20, pamięć 10, cena 10, stan 10, długość opisu do 15, liczba porównań do 25, dane potwierdzone przez użytkownika lub pobrane ze strony do 10. Nie wchodzi do średniej, więc nie może podnieść DealCheck Score.
