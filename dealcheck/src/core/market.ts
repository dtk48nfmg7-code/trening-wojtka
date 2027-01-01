import type { Condition, Listing, MarketObservation, MarketStats } from "./types";

export const MIN_SAMPLE = 3;
const MAX_AGE_DAYS = 90;

const group = (c: Condition | null) => (c === "new" ? "new" : c === "damaged" ? "damaged" : "used");

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Dopuszcza tylko porównywalne oferty: ta sama pamięć, ta sama grupa stanu
 * (nowy / używany / uszkodzony) i dane nie starsze niż 90 dni. Model filtrują dostawcy.
 * Potem odrzuca wartości skrajne (ponad 45% od mediany).
 */
export function computeStats(
  listing: Pick<Listing, "storageGb" | "condition" | "url"> & { isUsed?: boolean | null },
  pricePln: number | null,
  observations: MarketObservation[],
  now = new Date(),
): MarketStats | null {
  const seen = new Set<string>();
  const comparable = observations.filter((o) => {
    if (o.url && o.url === listing.url) return false;
    const key = o.url ?? `${o.sourceId}:${o.title}:${o.price}`;
    if (seen.has(key)) return false;
    seen.add(key);
    if (listing.storageGb && o.storageGb && o.storageGb !== listing.storageGb) return false;
    if (listing.condition && o.condition && group(o.condition) !== group(listing.condition)) return false;
    if (!listing.condition && listing.isUsed && o.condition && group(o.condition) !== "used") return false;
    return now.getTime() - Date.parse(o.observedAt) <= MAX_AGE_DAYS * 86_400_000;
  });
  if (comparable.length < MIN_SAMPLE) return null;

  const mid = median(comparable.map((o) => o.price));
  const kept = comparable.filter((o) => Math.abs(o.price - mid) / mid <= 0.45).sort((a, b) => a.price - b.price);
  if (kept.length < MIN_SAMPLE) return null;

  const prices = kept.map((o) => o.price);
  const med = median(prices);
  return {
    count: kept.length,
    median: Math.round(med),
    mean: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
    min: prices[0],
    max: prices[prices.length - 1],
    deltaPct: pricePln === null ? null : (pricePln - med) / med,
    observations: kept,
    rejected: observations.length - kept.length,
  };
}
