import { createServer } from "node:http";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";

process.env.PGLITE_DIR = "memory://test";
process.env.BETTER_AUTH_SECRET = "x".repeat(40);

import * as market from "@/server/market";
import { balance, ensureFreeGrant, grantCredits, startCheckout } from "@/server/billing";
import { getDb, schema } from "@/server/db";
import { consume } from "@/server/rate-limit";
import { deleteAnalysis, getAnalysis, listAnalyses, runAnalysis } from "@/server/services/analyses";
import { ask, conversation } from "@/server/services/assistant";
import { refreshPrice, updateOffer, watchlist } from "@/server/services/offers";
import { importListing } from "@/server/sources";
import { extractFacts } from "@/server/sources/extract";
import { isAllowed } from "@/server/sources/robots";
import { assertSafeUrl, isPublicAddress, safeGet } from "@/server/sources/safe-fetch";

const D = "iPhone 13 128 GB czarny, stan bardzo dobry, bateria 88%, bez blokady iCloud, mam paragon i pudełko. Odbiór osobisty w centrum miasta.";
const offer = (over = {}) => ({ title: "iPhone 13 128 GB", description: D, price: 1500, ...over });
let n = 0;
async function newUser() {
  const id = `u${++n}`;
  await (await getDb()).insert(schema.user).values({ id, name: id, email: `${id}@test.pl` });
  return id;
}
beforeAll(async () => void (await getDb()));

describe("limity i naliczanie", () => {
  it("jedna darmowa analiza, druga odrzucona bez naliczenia", async () => {
    const u = await newUser();
    expect(await balance(u)).toBe(1);
    await ensureFreeGrant(u);
    expect(await balance(u)).toBe(1);
    expect(await runAnalysis(u, { listing: offer() })).toMatchObject({ charged: true, reused: false });
    expect(await balance(u)).toBe(0);
    await expect(runAnalysis(u, { listing: offer({ price: 1300 }) })).rejects.toMatchObject({ code: "no_credits" });
    expect(await listAnalyses(u)).toHaveLength(1);
  });
  it("te same dane zwracają istniejący raport, także przy równoległych kliknięciach", async () => {
    const u = await newUser();
    await grantCredits(u, 5, "t1", "admin", "");
    const rs = await Promise.all([1, 2, 3].map(() => runAnalysis(u, { listing: offer() })));
    expect(new Set(rs.map((r) => r.id)).size).toBe(1);
    expect(rs.filter((r) => r.charged)).toHaveLength(1);
    expect(await balance(u)).toBe(5);
  });
  it("równoległe różne analizy nie przekroczą salda", async () => {
    const u = await newUser();
    const rs = await Promise.allSettled([1400, 1450, 1500].map((price) => runAnalysis(u, { listing: offer({ price }) })));
    expect(rs.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await balance(u)).toBe(0);
  });
  it("błąd w trakcie nie nalicza analizy", async () => {
    const u = await newUser();
    const spy = vi.spyOn(market, "gatherMarket").mockRejectedValueOnce(new Error("awaria"));
    await expect(runAnalysis(u, { listing: offer() })).rejects.toThrow("awaria");
    spy.mockRestore();
    await expect(runAnalysis(u, { listing: { title: "x" } })).rejects.toMatchObject({ code: "incomplete" });
    // Błąd już wewnątrz transakcji (zły typ załącznika) też wycofuje wszystko.
    await expect(runAnalysis(u, { listing: offer(), attachments: [{ kind: null as never, mime: "image/png", base64: "AAAA" }] })).rejects.toThrow();
    expect(await balance(u)).toBe(1);
    expect(await listAnalyses(u)).toHaveLength(0);
  });
  it("poprawki tej samej oferty są darmowe do limitu, inny model już nie", async () => {
    const u = await newUser();
    const first = await runAnalysis(u, { listing: offer() });
    const { offerId } = (await getAnalysis(u, first.id))!;
    await expect(runAnalysis(u, { offerId, listing: offer({ modelId: "galaxy-s23" }) })).rejects.toMatchObject({ code: "no_credits" });
    for (let i = 0; i < 5; i++) expect((await runAnalysis(u, { offerId, listing: offer({ price: 1400 - i }) })).charged).toBe(false);
    await expect(runAnalysis(u, { offerId, listing: offer({ price: 1200 }) })).rejects.toMatchObject({ code: "no_credits" });
  });
  it("raport bez oceny jest darmowy i nie zużywa poprawek", async () => {
    const u = await newUser();
    const vague = { title: "Telefon", price: 500 };
    const first = await runAnalysis(u, { listing: vague });
    expect(first.charged).toBe(false);
    expect((await getAnalysis(u, first.id))!.dealScore).toBeNull();
    expect(await balance(u)).toBe(1);
    const { offerId } = (await getAnalysis(u, first.id))!;
    expect((await runAnalysis(u, { offerId, listing: offer() })).charged).toBe(true);
    expect(await balance(u)).toBe(0);
    expect((await runAnalysis(u, { offerId, listing: { ...vague, modelId: "iphone-13" } })).charged).toBe(false);
    for (let i = 0; i < 5; i++) expect((await runAnalysis(u, { offerId, listing: offer({ price: 1400 - i }) })).charged).toBe(false);
    await expect(runAnalysis(u, { offerId, listing: offer({ price: 1200 }) })).rejects.toMatchObject({ code: "no_credits" });
  });
  it("akcesorium jest odrzucane bez naliczenia, chyba że użytkownik wskazał model", async () => {
    const u = await newUser();
    const etui = { title: "Etui iPhone 15 Pro", price: 50, description: "Nowe, nieużywane etui w kolorze czarnym, wysyłka." };
    await expect(runAnalysis(u, { listing: etui })).rejects.toMatchObject({ code: "not_phone" });
    expect(await balance(u)).toBe(1);
    await expect(runAnalysis(u, { listing: { ...etui, modelId: "iphone-15-pro", sources: { modelId: "user" } } })).resolves.toMatchObject({ reused: false });
  });
  it("usunięcie analizy nie zwraca limitu, a powtórzona płatność nie dodaje analiz", async () => {
    const u = await newUser();
    const { id } = await runAnalysis(u, { listing: offer() });
    await deleteAnalysis(u, id);
    expect(await balance(u)).toBe(0);
    expect(await grantCredits(u, 5, "pay_1", "purchase", "")).toBe(true);
    expect(await grantCredits(u, 5, "pay_1", "purchase", "")).toBe(false);
    expect(await balance(u)).toBe(5);
  });
  it("płatności są jawnie nieaktywne", async () => {
    await expect(startCheckout("x", "smart")).rejects.toMatchObject({ code: "payments_not_configured", status: 503 });
  });
});

describe("dostęp do danych", () => {
  it("cudza analiza, oferta i rozmowa są niewidoczne", async () => {
    const [a, b] = [await newUser(), await newUser()];
    const { id } = await runAnalysis(a, { listing: offer() });
    const { offerId } = (await getAnalysis(a, id))!;
    expect(await getAnalysis(b, id)).toBeNull();
    await expect(deleteAnalysis(b, id)).rejects.toMatchObject({ status: 404 });
    await expect(updateOffer(b, offerId, { favorite: true })).rejects.toMatchObject({ status: 404 });
    await expect(refreshPrice(b, offerId, 1)).rejects.toMatchObject({ status: 404 });
    await expect(ask(b, id, "Czy warto?")).rejects.toMatchObject({ status: 404 });
    await expect(runAnalysis(b, { offerId, listing: offer() })).rejects.toMatchObject({ status: 404 });
  });
});

describe("watchlist i asystent", () => {
  it("zapisuje historię ceny i prosi o ręczną cenę, gdy portal jest zamknięty", async () => {
    const u = await newUser();
    const { id } = await runAnalysis(u, { listing: offer({ url: "https://www.olx.pl/d/oferta/abc" }) });
    const { offerId } = (await getAnalysis(u, id))!;
    await updateOffer(u, offerId, { watched: true });
    await expect(refreshPrice(u, offerId, null)).rejects.toMatchObject({ code: "manual_required" });
    expect(await refreshPrice(u, offerId, 1350)).toEqual({ price: 1350, previous: 1500 });
    const [w] = await watchlist(u);
    expect(w.snapshots.map((s) => s.price)).toEqual([1500, 1350]);
    expect(w.analysis?.id).toBe(id);
  });
  it("bez modelu odpowiada z reguł i zapisuje rozmowę", async () => {
    const u = await newUser();
    const { id } = await runAnalysis(u, { listing: offer() });
    const r = await ask(u, id, "Jakie są największe zagrożenia?");
    expect(r.engine).toBe("rules");
    let text = "";
    for await (const c of r.stream) text += c;
    expect(text).toContain("nie znaczy, że zakup jest bezpieczny");
    expect((await conversation(u, id)).map((m) => m.role)).toEqual(["user", "assistant"]);
  });
});

describe("baza cen", () => {
  it("używa cen innych osób, ale jedna osoba nie ustawi mediany", async () => {
    const [spam, u] = [await newUser(), await newUser()];
    const comps = Array.from({ length: 8 }, (_, i) => ({ title: "", price: 500 + i, url: `https://spam.example.com/${i}` }));
    await runAnalysis(spam, { listing: { title: "iPhone 14 Pro 256 GB", price: 3000, description: "", comparables: comps } });
    const { id } = await runAnalysis(u, { listing: { title: "iPhone 14 Pro 256 GB", price: 2500, description: "" } });
    expect((await getAnalysis(u, id))!.report.market.stats?.count).toBeLessThanOrEqual(3);
    const rows = await (await getDb()).select().from(schema.priceObservations).where(eq(schema.priceObservations.modelId, "iphone-14-pro"));
    expect(rows).toHaveLength(8);
  });
});

it("limit zapytań", async () => {
  await consume("k", 2, 60_000);
  await consume("k", 2, 60_000);
  await expect(consume("k", 2, 60_000)).rejects.toMatchObject({ status: 429 });
});

describe("pobieranie stron", () => {
  it.each(["127.0.0.1", "10.0.0.1", "192.168.1.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1", "0.0.0.0", "100.64.0.1"])("odrzuca adres %s", (ip) => expect(isPublicAddress(ip)).toBe(false));
  it("przepuszcza publiczny", () => expect(isPublicAddress("93.184.216.34")).toBe(true));
  it.each(["http://127.0.0.1/", "http://localhost/", "http://[::1]/", "http://2130706433/", "http://a.pl:8080/", "ftp://a.pl/", "http://u:p@a.pl/"])("odrzuca %s", (u) => expect(() => assertSafeUrl(u)).toThrow());
  it("nie łączy się z nazwą wskazującą na localhost", async () => {
    let hit = false;
    const s = createServer((_, r) => { hit = true; r.end(); }).listen(0);
    await expect(safeGet("http://localhost.localdomain/")).rejects.toThrow();
    s.close();
    expect(hit).toBe(false);
  });
  it("nie pobiera z portali bez oficjalnego dostępu", async () => {
    for (const u of ["https://www.olx.pl/d/x", "https://allegrolokalnie.pl/x", "https://www.vinted.pl/x"])
      expect(await importListing(u)).toMatchObject({ status: "manual" });
  });
  it("robots.txt", () => {
    const r = "User-agent: *\nDisallow: /konto\nDisallow: /*?q=\nAllow: /konto/pomoc\n\nUser-agent: Zly\nDisallow: /";
    expect(isAllowed(r, "/oferta/1")).toBe(true);
    expect(isAllowed(r, "/konto/x")).toBe(false);
    expect(isAllowed(r, "/konto/pomoc")).toBe(true);
    expect(isAllowed(r, "/szukaj?q=1")).toBe(false);
    expect(isAllowed("User-agent: DealCheckBot\nDisallow: /", "/a")).toBe(false);
    expect(isAllowed("User-agent: *\nDisallow: /*.pdf$", "/a.pdf")).toBe(false);
    expect(isAllowed("User-agent: *\nDisallow: /*.pdf$", "/a.pdf?x")).toBe(true);
    expect(isAllowed("User-agent: *\nDisallow:", "/a")).toBe(true);
  });
  it("czyta JSON-LD i meta", () => {
    const html = `<title>x</title><meta property="og:title" content="Tytuł &amp; opis"><script type="application/ld+json">{"@graph":[{"@type":"Product","name":"iPhone 13 128 GB","description":"Stan<br>dobry","image":["a","b"],"offers":[{"price":"1 499,00","priceCurrency":"PLN"}]}]}</script>`;
    expect(extractFacts(html)).toMatchObject({ title: "iPhone 13 128 GB", description: "Stan\ndobry", price: 1499, currency: "PLN", imagesCount: 2 });
    expect(extractFacts(`<meta property="og:title" content="Tytuł &amp; opis">`)).toMatchObject({ title: "Tytuł & opis", price: null });
    expect(extractFacts(`<script type="application/ld+json">{zepsute</script>`).title).toBe("");
  });
});
