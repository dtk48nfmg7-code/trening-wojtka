import { expect, test } from "@playwright/test";
import { analyzeOffer, register } from "./helpers";

const noOverflow = (page: import("@playwright/test").Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("strony mieszczą się w ekranie, bez błędów w konsoli", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await register(page);
  await analyzeOffer(page);
  const report = new URL(page.url()).pathname;
  for (const path of ["/", "/demo", "/demo/iphone-15-pro", "/metodologia", "/analiza", "/app", "/app/analizy", report, "/app/porownywarka?o=demo:iphone-13,demo:galaxy-s23,demo:iphone-15-pro", "/app/watchlist", "/app/asystent", "/app/konto", "/nie-ma"]) {
    await page.goto(path);
    expect(await noOverflow(page), path).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("dolna nawigacja nie zasłania końca treści", async ({ page, isMobile }) => {
  test.skip(!isMobile, "tylko telefon");
  await register(page);
  await page.goto("/app/konto");
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const last = await page.getByRole("button", { name: "Usuń konto" }).boundingBox();
  const nav = await page.getByRole("navigation", { name: "Aplikacja" }).last().boundingBox();
  expect(last!.y + last!.height).toBeLessThan(nav!.y);
});

test("prezentacja: przewijanie w dół i w górę daje ten sam obraz", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('.cine[data-mode="scroll"]')).toBeVisible();
  const at = async (share: number) => {
    await page.evaluate((s) => { const el = document.querySelector(".cine")!; scrollTo(0, (el as HTMLElement).offsetTop + (el.clientHeight - innerHeight) * s); }, share);
    // Animacja dogania przewijanie z łagodnym opóźnieniem, więc czekamy, aż obraz się ustali.
    const read = () => page.evaluate(() => ["[data-s1='2']", "[data-office]", "[data-s4]", "[data-s5]"].map((s) => Math.round(Number(getComputedStyle(document.querySelector(s)!).opacity) * 20)));
    for (let last = "", now = await read(); ; now = await read()) {
      if (JSON.stringify(now) === last) return now;
      last = JSON.stringify(now);
      await page.waitForTimeout(900);
    }
  };
  const down = [await at(0.15), await at(0.45), await at(0.8)];
  await at(1);
  const up = [await at(0.8), await at(0.45), await at(0.15)].reverse();
  expect(up).toEqual(down);
});

test("ograniczony ruch: cała treść prezentacji jest widoczna bez animacji", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", baseURL: test.info().project.use.baseURL });
  const page = await ctx.newPage();
  await page.goto("/");
  for (const t of ["Ogłoszenie wygląda dobrze.", "Dla kogo jest DealCheck", "Rekomendacja"]) await expect(page.getByText(t, { exact: true })).toBeVisible();
  expect(await noOverflow(page)).toBeLessThanOrEqual(0);
  await ctx.close();
});

test("prezentacja bez WebGL pokazuje obraz telefonu", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (get as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof get;
  });
  await page.goto("/");
  await page.evaluate(() => { const el = document.querySelector(".cine") as HTMLElement; scrollTo(0, el.offsetTop + (el.clientHeight - innerHeight) * 0.15); });
  const still = page.locator("[data-phone-still]");
  await expect(still).toBeInViewport({ ratio: 0.8 });
  await expect.poll(() => still.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});
