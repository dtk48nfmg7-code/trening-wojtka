import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { analyzeOffer, register } from "./helpers";

test("WCAG 2.1 AA na głównych ekranach", async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ ...test.info().project.use, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await register(page);
  await analyzeOffer(page);
  const found: string[] = [];
  for (const path of [new URL(page.url()).pathname, "/", "/demo", "/analiza", "/metodologia", "/app", "/app/analizy", "/app/porownywarka?o=demo:iphone-13,demo:galaxy-s23", "/app/asystent", "/app/konto"]) {
    await page.goto(path);
    await page.waitForTimeout(400);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    for (const v of violations) found.push(`${path} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  }
  expect(found).toEqual([]);
  await ctx.close();
});
