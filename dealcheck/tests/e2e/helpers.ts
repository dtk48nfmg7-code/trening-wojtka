import { expect, type Page } from "@playwright/test";

export const TEXT = "Sprzedam iPhone 13 128 GB w kolorze czarnym. Stan bardzo dobry, na ramce jedna drobna rysa. Kondycja baterii 89%. Telefon nie był naprawiany, bez blokady iCloud. W zestawie pudełko. Mam paragon z IMEI, możliwy odbiór osobisty. Cena 1490 zł.";
export const PASSWORD = "bardzo-dlugie-haslo";

export async function register(page: Page, email = `${crypto.randomUUID()}@example.com`) {
  await page.goto("/rejestracja");
  await fillAccount(page, email);
  await expect(page).toHaveURL(/\/app$/);
  return email;
}
export async function fillAccount(page: Page, email: string) {
  await page.getByLabel("Imię lub nazwa").fill("Ala");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło").fill(PASSWORD);
  await page.getByRole("button", { name: "Załóż konto" }).click();
}
export async function fillListing(page: Page, text = TEXT, prices = ["1550", "1620", "1700"]) {
  await page.getByLabel("Treść ogłoszenia").fill(text);
  for (const [i, p] of prices.entries()) await page.getByLabel(`Oferta ${i + 1}: cena w zł`).fill(p);
}
export async function analyzeOffer(page: Page) {
  await page.goto("/analiza");
  await fillListing(page);
  await page.getByRole("button", { name: "Analizuj ofertę" }).click();
  await expect(page).toHaveURL(/\/app\/analizy\/[0-9a-f-]{36}/);
}
