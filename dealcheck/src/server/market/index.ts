import "server-only";
import { and, desc, eq, gte, isNull, or } from "drizzle-orm";
import { findDevice } from "@/core/catalog";
import { computeStats, MIN_SAMPLE } from "@/core/market";
import { plural } from "@/core/text";
import type { Condition, Listing, MarketObservation, MarketResult } from "@/core/types";
import { getDb, schema } from "../db";
import { PROVIDERS } from "./providers";

const P = schema.priceObservations;
/** Jedna osoba nie może sama ustawić mediany w bazie DealCheck. */
const MAX_PER_CONTRIBUTOR = 3;

async function fromOwnBase(listing: Listing, modelId: string, userId: string): Promise<MarketObservation[]> {
  const rows = await (await getDb())
    .select()
    .from(P)
    .where(
      and(
        eq(P.modelId, modelId),
        gte(P.observedAt, new Date(Date.now() - 90 * 86_400_000)),
        listing.storageGb ? or(eq(P.storageGb, listing.storageGb), isNull(P.storageGb)) : undefined,
      ),
    )
    .orderBy(desc(P.observedAt))
    .limit(200);
  const per = new Map<string, number>();
  return rows
    .filter((r) => {
      const who = r.contributorId ?? r.id;
      const n = (per.get(who) ?? 0) + 1;
      per.set(who, n);
      return who === userId || n <= MAX_PER_CONTRIBUTOR;
    })
    .slice(0, 40)
    .map((r) => ({
      price: r.pricePln,
      title: `${findDevice(r.modelId)?.name ?? "Oferta"}`,
      url: r.url,
      source: "Baza DealCheck (ceny podane przez użytkowników)",
      sourceId: "dealcheck",
      observedAt: r.observedAt.toISOString(),
      condition: r.condition as Condition | null,
      storageGb: r.storageGb,
    }));
}

export async function gatherMarket(listing: Listing, pricePln: number | null, userId: string): Promise<MarketResult> {
  const sources: MarketResult["sources"] = [];
  const offers = (n: number) => `${n} ${plural(n, "oferta", "oferty", "ofert")}`;

  const own: MarketObservation[] = listing.comparables.map((c) => ({
    price: Math.round(c.price),
    title: c.title || "Oferta podana przez Ciebie",
    url: c.url,
    source: "Dodane przez Ciebie",
    sourceId: "user",
    observedAt: new Date().toISOString(),
    condition: null,
    storageGb: null,
  }));
  sources.push({ id: "user", label: "Oferty dodane przez Ciebie", status: own.length ? "ok" : "empty", note: own.length ? offers(own.length) : `Dodaj co najmniej ${MIN_SAMPLE}, aby ocenić cenę.` });

  const device = findDevice(listing.modelId);
  if (!device) {
    sources.push({ id: "auto", label: "Wyszukiwanie automatyczne", status: "empty", note: "Model nie został rozpoznany, więc nie szukamy, żeby nie porównywać różnych urządzeń." });
    return { stats: computeStats(listing, pricePln, own), sources };
  }

  const base = await fromOwnBase(listing, device.id, userId);
  sources.push({ id: "dealcheck", label: "Baza DealCheck", status: base.length ? "ok" : "empty", note: base.length ? offers(base.length) : "Nie mamy jeszcze cen tego modelu." });

  const auto = await Promise.all(
    PROVIDERS.map(async (p): Promise<MarketObservation[]> => {
      if (!p.configured()) {
        sources.push({ id: p.id, label: p.label, status: "not_configured", note: "Integracja nie jest jeszcze włączona." });
        return [];
      }
      try {
        const found = await p.search({ device, storageGb: listing.storageGb, condition: listing.condition });
        sources.push({ id: p.id, label: p.label, status: found.length ? "ok" : "empty", note: found.length ? offers(found.length) : "Brak porównywalnych ofert." });
        return found;
      } catch (e) {
        console.error("[market]", p.id, e instanceof Error ? e.message : e);
        sources.push({ id: p.id, label: p.label, status: "error", note: "Źródło nie odpowiedziało. Raport powstał bez niego." });
        return [];
      }
    }),
  );
  return { stats: computeStats(listing, pricePln, [...own, ...base, ...auto.flat()]), sources };
}
