import { describe, expect, it } from "vitest";
import { answerFromRules } from "@/core/assistant-rules";
import { DEVICES, recognizeDevice } from "@/core/catalog";
import { compareReports } from "@/core/compare";
import { DEMOS } from "@/core/demo";
import { computeStats } from "@/core/market";
import { fillFromText, parseListingText, withoutParsed } from "@/core/parser";
import { analyze } from "@/core/report";
import { detectRisks } from "@/core/risks";
import { DEAL_WEIGHTS } from "@/core/scoring";
import { normalize } from "@/core/text";
import { listingSchema, type ListingDraft, type MarketObservation } from "@/core/types";

const NOW = new Date("2026-12-30T12:00:00Z");
const listing = (d: ListingDraft = {}) => fillFromText(listingSchema.parse(d));
const obs = (prices: number[], over: Partial<MarketObservation> = {}): MarketObservation[] =>
  prices.map((price, i) => ({ price, title: `o${i}`, url: `https://example.com/${i}`, source: "test", sourceId: "user", observedAt: NOW.toISOString(), condition: null, storageGb: null, ...over }));
const run = (d: ListingDraft, prices: number[] = []) => {
  const l = listing(d);
  return analyze(l, { now: NOW, pricePln: l.price, market: { stats: computeStats(l, l.price, obs(prices), NOW), sources: [] } });
};
const risksOf = (description: string) => detectRisks(listing({ description }), null).map((r) => r.id);
const LONG = "Telefon używany przez rok, zawsze w etui i ze szkłem. Ekran bez rys, ramka z jedną drobną rysą. Wszystko sprawne, zapraszam do kontaktu i sprawdzenia na miejscu. ";

describe("uzupełnianie z tekstu", () => {
  it("nie nadpisuje świadomego „nie wiem” użytkownika", () => {
    const l = listing({ description: "Bateria 89%, pudełko w zestawie", hasBox: null, sources: { hasBox: "user" } });
    expect(l.hasBox).toBeNull();
    expect(l.batteryHealth).toBe(89);
  });
  it("po zmianie treści odczytuje wartości od nowa", () => {
    const l = listing({ description: "iPhone 13, bateria 89%", price: 1500, sources: { price: "user" } });
    const again = fillFromText({ ...withoutParsed(l), description: "iPhone 13, bateria 95%" });
    expect(again.batteryHealth).toBe(95);
    expect(again.price).toBe(1500);
  });
});

describe("rozpoznawanie modelu", () => {
  it.each([
    ["iPhone 13 Pro Max 256GB", "iphone-13-pro-max"],
    ["iphone 13 128", "iphone-13"],
    ["Sprzedam iPhone13 mini", "iphone-13-mini"],
    ["Samsung S23+ 256", "galaxy-s23-plus"],
    ["galaxy s23 plus", "galaxy-s23-plus"],
    ["Samsung Galaxy S24 Ultra", "galaxy-s24-ultra"],
    ["Pixel 8 Pro", "pixel-8-pro"],
    ["iPhone SE 2022", "iphone-se-2022"],
    ["Galaxy Z Flip 6", "galaxy-z-flip6"],
  ])("%s", (text, id) => expect(recognizeDevice(normalize(text))?.id).toBe(id));
  it("nie zgaduje", () => expect(recognizeDevice(normalize("Nokia 3310, 13 lat"))).toBeNull());
  it("ma unikalne identyfikatory i rozpoznaje własne nazwy", () => {
    expect(new Set(DEVICES.map((d) => d.id)).size).toBe(DEVICES.length);
    for (const d of DEVICES) expect(recognizeDevice(normalize(d.name))?.id).toBe(d.id);
  });
});

describe("parser", () => {
  it("czyta typowe ogłoszenie", () => {
    const f = parseListingText("iPhone 13 128 GB czarny. Kondycja baterii 87%. Bez blokady iCloud, bez simlocka. Pudełko, brak ładowarki. Mam paragon. Odbiór osobisty. Cena 1 499 zł");
    expect(f).toMatchObject({ modelId: "iphone-13", storageGb: 128, batteryHealth: 87, accountUnlocked: true, simUnlocked: true, hasBox: true, hasCharger: false, hasProof: true, pickupPossible: true, price: 1499, color: "Czarny" });
  });
  it("RAM/pamięć: 8/256", () => expect(parseListingText("Galaxy S23 8/256").storageGb).toBe(256));
  it("przeczenia", () => {
    expect(parseListingText("telefon nie był naprawiany").repaired).toBe(false);
    expect(parseListingText("wymieniona bateria w serwisie").repaired).toBe(true);
    expect(parseListingText("gwarancja minęła").hasWarranty).toBe(false);
    expect(parseListingText("brak paragonu").hasProof).toBe(false);
  });
  it("milczenie to brak danych, a nie „nie”", () => {
    const l = listing({ description: "Sprzedam telefon" });
    expect([l.hasBox, l.hasProof, l.repaired, l.accountUnlocked, l.condition, l.price]).toEqual([null, null, null, null, null, null]);
  });
  it("nie nadpisuje danych użytkownika", () => {
    const l = listing({ description: "iPhone 13 128 GB cena 1500 zł", price: 1400, storageGb: 256, sources: { price: "user" } });
    expect(l.price).toBe(1400);
    expect(l.storageGb).toBe(256);
    expect(l.sources.price).toBe("user");
  });
});

describe("ryzyko", () => {
  it("wykrywa blokadę, ale rozumie jej brak", () => {
    expect(risksOf("telefon zablokowany na icloud")).toContain("account-lock");
    expect(risksOf("bez blokady iCloud, wszystko sprawne")).not.toContain("account-lock");
    expect(risksOf("nie ma blokady icloud")).not.toContain("account-lock");
  });
  it("wykrywa przedpłatę i usterki", () => {
    expect(risksOf("Płatność z góry blikiem")).toContain("prepayment");
    expect(risksOf("Nie działa Face ID, reszta ok")).toEqual(["biometrics"]);
    expect(risksOf("Bez pęknięć i bez usterek")).toEqual([]);
  });
  it("brak informacji nie podnosi ryzyka", () => {
    const quiet = run({ title: "iPhone 13", description: LONG });
    expect(quiet.risks).toEqual([]);
    expect(quiet.scores.risk.value).toBeLessThanOrEqual(8);
  });
  it("wychwytuje niemożliwą pamięć", () => expect(detectRisks(listing({ title: "iPhone 13 64 GB" }), null).map((r) => r.id)).toContain("storage-mismatch"));
});

describe("rynek", () => {
  it("wymaga trzech ofert", () => expect(computeStats(listing(), 1000, obs([900, 1000]), NOW)).toBeNull());
  it("odrzuca inną pamięć, stan, duplikaty, stare i skrajne", () => {
    const l = listing({ storageGb: 128, condition: "good", url: "https://example.com/self" });
    const s = computeStats(l, 900, [
      ...obs([1000, 1100, 1200], { storageGb: 128 }),
      ...obs([5000], { url: "https://x.pl/1" }),
      ...obs([1100], { url: "https://x.pl/2", storageGb: 512 }),
      ...obs([1100], { url: "https://x.pl/3", condition: "new" }),
      ...obs([1100], { url: "https://x.pl/4", observedAt: "2026-01-01T00:00:00Z" }),
      ...obs([1100], { url: "https://example.com/self" }),
      ...obs([1000], { url: "https://example.com/0" }),
    ], NOW)!;
    expect(s.count).toBe(3);
    expect([s.min, s.median, s.max]).toEqual([1000, 1100, 1200]);
    expect(s.deltaPct).toBeCloseTo(-0.1818, 3);
  });
});

describe("punktacja", () => {
  const good = { title: "iPhone 13 128 GB czarny", description: `${LONG} Stan bardzo dobry. Bateria 91%. Bez blokady iCloud. Mam paragon. Pudełko.`, price: 1400, photosCount: 6, sources: { price: "user" as const } };
  it("wagi sumują się do 1", () => expect(Object.values(DEAL_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1));
  it("dobra oferta jest zielona, a każdy wynik ma uzasadnienie", () => {
    const r = run(good, [1450, 1500, 1550, 1600, 1650]);
    expect(r.scores.deal.band).toBe("green");
    for (const s of Object.values(r.scores)) expect(s.reasons.length).toBeGreaterThan(0);
  });
  it("mediana = 60 punktów, drożej = mniej, taniej = więcej", () => {
    const p = (price: number) => run({ ...good, price }, [900, 1000, 1100]).scores.price.value!;
    expect(p(1000)).toBe(60);
    expect(p(900)).toBe(80);
    expect(p(1100)).toBe(45);
  });
  it("bez cen wynik jest częściowy i nigdy zielony", () => {
    const r = run(good);
    expect(r.partial).toBe(true);
    expect(r.scores.price.value).toBeNull();
    expect(r.scores.deal.value).toBeLessThan(70);
  });
  it("krytyczny sygnał ogranicza wynik mimo świetnej ceny", () => {
    const r = run({ ...good, description: `${good.description} Tylko przelew z góry.` }, [1450, 1500, 1550, 1600]);
    expect(r.scores.deal.value).toBeLessThanOrEqual(35);
    expect(r.recommendation.band).toBe("red");
  });
  it("skrajnie niska cena to ostrzeżenie, a nie premia", () => {
    const r = run({ ...good, price: 700 }, [1450, 1500, 1550]);
    expect(r.scores.price.value).toBe(60);
    expect(r.risks.map((x) => x.id)).toContain("too-cheap");
  });
  it("puste dane dają szary wynik", () => {
    const r = run({ title: "telefon" });
    expect(r.scores.deal.value).toBeNull();
    expect(r.scores.deal.band).toBe("gray");
    expect(r.recommendation.band).toBe("gray");
  });
  it("Confidence nie podnosi wyniku ogólnego", () => {
    const full = listing(good);
    const a = run({ ...full, sources: {} }, [1450, 1500, 1550]);
    const b = run({ ...full, sources: { price: "user", modelId: "user", storageGb: "user" } }, [1450, 1500, 1550]);
    expect(b.scores.confidence.value).toBeGreaterThan(a.scores.confidence.value!);
    expect(b.scores.deal.value).toBe(a.scores.deal.value);
  });
  it("punkty w uzasadnieniu kompletności sumują się do wyniku", () => {
    const c = run(good).scores.completeness;
    expect(c.reasons.reduce((s, r) => s + (r.points ?? 0), 0)).toBe(c.value);
  });
});

describe("demo, porównanie, asystent", () => {
  it("dema są oznaczone i mają trzy różne kategorie", () => {
    expect(DEMOS.every((d) => d.report.demo)).toBe(true);
    expect(DEMOS.map((d) => d.report.scores.deal.band)).toEqual(["green", "yellow", "red"]);
  });
  it("porównanie wskazuje lepszą, a przy remisie nie", () => {
    const rs = DEMOS.map((d) => d.report);
    expect(compareReports(rs, DEMOS.map((d) => d.pricePln)).winner).toBe(0);
    expect(compareReports([rs[0], rs[0]], [1490, 1490]).winner).toBeNull();
  });
  it("asystent z reguł odpowiada na podstawowe pytania i nie zmyśla", () => {
    const ctx = { report: DEMOS[0].report, pricePln: 1490, previous: [] };
    expect(answerFromRules("Czy warto negocjować cenę?", ctx)).toContain("mediany");
    expect(answerFromRules("Co zapytać sprzedawcę?", { ...ctx, report: DEMOS[1].report })).toContain("•");
    expect(answerFromRules("Czy ta oferta jest lepsza od poprzedniej?", ctx)).toContain("Nie masz wcześniejszej");
    expect(answerFromRules("Jakie są największe zagrożenia?", { ...ctx, report: DEMOS[2].report })).toContain("z góry");
    expect(answerFromRules("Jaka będzie pogoda?", ctx)).toBeNull();
  });
});
