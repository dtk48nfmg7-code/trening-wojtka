import { expect, test } from "@playwright/test";
import { analyzeOffer, fillAccount, fillListing, PASSWORD, register, TEXT } from "./helpers";

test("gość: link → treść → konto → raport, bez utraty danych", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Link do ogłoszenia").fill("Zobacz https://www.olx.pl/d/oferta/iphone-13-CID99-ID1.html?reason=x");
  await page.getByRole("button", { name: "Analizuj ofertę" }).click();
  await expect(page).toHaveURL(/\/analiza\?url=/);
  await expect(page.getByText(/OLX nie udostępnia nam/)).toBeVisible();

  await fillListing(page);
  await expect(page.getByRole("complementary").getByText("iPhone 13 128 GB")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Treść ogłoszenia")).toHaveValue(TEXT);

  await page.getByRole("button", { name: "Analizuj ofertę" }).click();
  await fillAccount(page, `${crypto.randomUUID()}@example.com`);
  await expect(page.getByText("Pierwsza analiza jest darmowa. Wymaga konta")).toBeHidden();
  await page.getByRole("button", { name: "Analizuj ofertę" }).click();

  await expect(page).toHaveURL(/\/app\/analizy\//);
  await expect(page.getByRole("heading", { level: 1, name: "iPhone 13 128 GB" })).toBeVisible();
  await expect(page.getByText("Dane przykładowe")).toHaveCount(0);
  for (const s of ["Analiza ceny", "Parametry produktu", "Kompletność ogłoszenia", "Potencjalne ryzyka", "Zalety i wady", "Co zapytać sprzedawcę?", "Rekomendacja końcowa"])
    await expect(page.getByRole("button", { name: new RegExp(`^${s.replace("?", "\\?")}`) }).first()).toBeVisible();

  const pros = page.getByRole("button", { name: /^Zalety i wady/ });
  await expect(page.getByText("Oryginalne pudełko w zestawie.")).toBeHidden();
  await pros.click();
  await expect(page.getByText("Oryginalne pudełko w zestawie.")).toBeVisible();
  await pros.click();
  await expect(page.getByText("Oryginalne pudełko w zestawie.")).toBeHidden();
});

test("konto: historia, ulubione, watchlist, porównanie, asystent, limity i usuwanie", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const email = await register(page);
  await analyzeOffer(page);
  const report = page.url();

  await page.getByRole("button", { name: "Dodaj do ulubionych" }).click();
  await expect(page.getByRole("button", { name: "Ulubiona", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Obserwuj", exact: true }).click();
  await expect(page.getByRole("button", { name: "Obserwujesz" })).toBeVisible();

  await page.getByRole("button", { name: "Czy warto negocjować cenę?" }).click();
  await expect(page.getByText("Odpowiedź z reguł, na podstawie raportu")).toBeVisible();
  await page.getByLabel("Pytanie do asystenta").fill("Kto wygra mecz?");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/nie umiem odpowiedzieć bez modelu/)).toBeVisible();

  // Rozmowa i flagi są zapisane na serwerze: widać je na innym urządzeniu po zalogowaniu.
  const other = await browser.newContext();
  const phone = await other.newPage();
  await phone.goto(report);
  await expect(phone).toHaveURL(/\/logowanie\?dalej=/);
  await phone.getByLabel("E-mail").fill(email);
  await phone.getByLabel("Hasło").fill(PASSWORD);
  await phone.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(phone).toHaveURL(report);
  await expect(phone.getByRole("button", { name: "Obserwujesz" })).toBeVisible();
  await expect(phone.getByText(/nie umiem odpowiedzieć bez modelu/)).toBeVisible();
  await other.close();

  await page.goto("/app/watchlist");
  await page.getByRole("button", { name: "Odśwież cenę" }).click();
  await expect(page.getByText(/nie ma linku/)).toBeVisible();
  await page.getByLabel(/^Aktualna cena/).fill("1390");
  await page.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByText(/spadek o 100/)).toBeVisible();

  await page.goto("/app/porownywarka");
  await page.getByRole("button", { name: /iPhone 13 128 GB 1 490 zł · \d/ }).click();
  await page.getByRole("button", { name: /Galaxy S23/ }).click();
  await expect(page.getByRole("heading", { name: "Werdykt" })).toBeVisible();
  await expect(page.getByText("Dane przykładowe", { exact: true })).toBeVisible();

  // Darmowa analiza jest zużyta: inna oferta zostaje odrzucona, a saldo się nie zmienia.
  await page.goto("/analiza");
  await fillListing(page, "Samsung Galaxy S23 256 GB, stan dobry, sprawny, cena 1700 zł, odbiór osobisty.");
  await page.getByRole("button", { name: "Analizuj ofertę" }).click();
  await expect(page.getByText(/Nie masz już dostępnych analiz/)).toBeVisible();

  // Poprawka tej samej oferty jest bezpłatna.
  await page.goto(report);
  await page.getByRole("link", { name: "Popraw i analizuj ponownie" }).click();
  await page.getByLabel("Kondycja baterii w %").fill("78");
  await page.getByRole("button", { name: "Analizuj ponownie" }).click();
  await page.waitForURL((u) => u.pathname.startsWith("/app/analizy/") && u.href !== report);
  await expect(page.getByText(/bateria 78%/).first()).toBeVisible();

  await page.goto("/app/konto");
  await expect(page.getByText("Wykorzystane analizy: 1")).toBeVisible();
  for (const b of await page.getByRole("button", { name: "Wkrótce" }).all()) await expect(b).toBeDisabled();

  await page.goto("/app/analizy");
  await page.getByRole("button", { name: /^Usuń analizę/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Usuń analizę" }).click();
  await expect(page.getByRole("button", { name: /^Usuń analizę/ })).toHaveCount(1);

  await page.goto("/app/konto");
  await page.getByRole("button", { name: "Wyloguj się" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/app");
  await expect(page).toHaveURL(/\/logowanie/);
});

test("cudzy raport jest niedostępny", async ({ page, browser }) => {
  await register(page);
  await analyzeOffer(page);
  const other = await browser.newContext();
  const p = await other.newPage();
  await register(p);
  await p.goto(page.url());
  await expect(p.getByRole("heading", { name: "Tej strony nie ma" })).toBeVisible();
  await other.close();
});

test("zrzut ekranu: tekst odczytany lokalnie trafia do treści", async ({ page }) => {
  test.setTimeout(120_000);
  const sent: string[] = [];
  page.on("request", (r) => r.method() === "POST" && sent.push(r.url()));
  await page.setContent(`<div style="font:34px/1.5 Arial;padding:30px;width:900px;background:#fff;color:#000">Samsung Galaxy S23 256 GB<br>Cena: 1700 zł<br>Stan dobry, bateria 91%</div>`);
  const shot = await page.locator("div").screenshot();
  await page.goto("/analiza");
  await page.locator('input[data-kind="screenshot"]').setInputFiles({ name: "zrzut.png", mimeType: "image/png", buffer: shot });
  await expect(page.getByLabel("Treść ogłoszenia")).toHaveValue(/Galaxy S23/, { timeout: 90_000 });
  await expect(page.getByRole("complementary").getByText("Galaxy S23 256 GB")).toBeVisible();
  expect(sent).toEqual([]);
});

test("formularze tłumaczą błędy", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Analizuj ofertę" }).click();
  await expect(page.getByText("Wklej link do ogłoszenia, które chcesz sprawdzić.")).toBeVisible();
  await page.goto("/analiza");
  await page.getByRole("button", { name: "Analizuj ofertę" }).click();
  await expect(page.getByText(/Wklej treść ogłoszenia albo wybierz model/)).toBeVisible();
  await page.goto("/logowanie?dalej=//zly.example");
  await page.getByLabel("E-mail").fill("nikt@example.com");
  await page.getByLabel("Hasło").fill("nieprawidlowe-haslo");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.getByText("Nieprawidłowy e-mail lub hasło.")).toBeVisible();
});
