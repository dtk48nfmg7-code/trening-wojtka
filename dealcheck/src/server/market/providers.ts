import "server-only";
import { formatStorage, recognizeDevice, type Device } from "@/core/catalog";
import { parseListingText } from "@/core/parser";
import { normalize } from "@/core/text";
import type { Condition, MarketObservation } from "@/core/types";
import { env, integrations } from "../env";
import { toPln } from "./fx";

export interface MarketQuery {
  device: Device;
  storageGb: number | null;
  condition: Condition | null;
}

/** Nowe źródło cen = nowy obiekt w tablicy PROVIDERS. Dozwolone są tylko oficjalne API. */
export interface MarketProvider {
  id: "ebay" | "allegro";
  label: string;
  configured(): boolean;
  search(q: MarketQuery): Promise<MarketObservation[]>;
}

const ACCESSORY = /\b(etui|case|cover|szklo|folia|pokrowiec|ladowark\w+|kabel|adapter|pudelko|box only|plecki|klapka|wyswietlacz|lcd|bateria do|obudowa|atrapa|dummy)\b/;

/** Wyszukiwarki zwracają też akcesoria i inne modele. Zostawiamy tylko ten sam model i pamięć. */
export function toObservation(
  q: MarketQuery,
  item: { title: string; price: number; url: string | null; condition: Condition | null },
  source: { id: "ebay" | "allegro"; label: string },
): MarketObservation | null {
  const n = normalize(item.title);
  if (recognizeDevice(n)?.id !== q.device.id || !(item.price > 100)) return null;
  const facts = parseListingText(item.title);
  if (ACCESSORY.test(n) && facts.hasBox !== true && facts.hasCharger !== true) return null;
  if (facts.condition === "damaged" && q.condition !== "damaged") return null;
  if (q.storageGb && facts.storageGb !== q.storageGb) return null;
  return {
    price: Math.round(item.price),
    title: item.title.slice(0, 160),
    url: item.url,
    source: source.label,
    sourceId: source.id,
    observedAt: new Date().toISOString(),
    condition: item.condition ?? facts.condition ?? null,
    storageGb: facts.storageGb ?? null,
  };
}

const phrase = (q: MarketQuery) => `${q.device.brand === "Samsung" ? "Samsung " : q.device.brand === "Google" ? "Google " : ""}${q.device.name}${q.storageGb ? ` ${formatStorage(q.storageGb).replace(" ", "")}` : ""}`;

const tokens = new Map<string, { value: string; expires: number }>();
async function clientToken(id: string, url: string, user: string, pass: string, body: Record<string, string>) {
  const hit = tokens.get(id);
  if (hit && hit.expires > Date.now() + 60_000) return hit.value;
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`${id}: autoryzacja ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  tokens.set(id, { value: j.access_token, expires: Date.now() + j.expires_in * 1000 });
  return j.access_token;
}

async function getJson<T>(id: string, url: string, headers: Record<string, string>): Promise<T> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error(`${id}: odpowiedź ${res.status}`);
  return (await res.json()) as T;
}

/** eBay Browse API (oficjalne, client credentials). */
const ebay: MarketProvider = {
  id: "ebay",
  label: "eBay (oficjalne API)",
  configured: () => integrations().ebay,
  async search(q) {
    const e = env();
    const token = await clientToken("ebay", "https://api.ebay.com/identity/v1/oauth2/token", e.EBAY_CLIENT_ID!, e.EBAY_CLIENT_SECRET!, {
      grant_type: "client_credentials",
      scope: "https://api.ebay.com/oauth/api_scope",
    });
    const params = new URLSearchParams({ q: phrase(q), category_ids: "9355", limit: "50", filter: `conditions:{${q.condition === "new" ? "NEW" : "USED"}}` });
    type Item = { title: string; itemWebUrl?: string; price?: { value: string; currency: string } };
    const j = await getJson<{ itemSummaries?: Item[] }>("ebay", `https://api.ebay.com/buy/browse/v1/item_summary/search?${params}`, {
      authorization: `Bearer ${token}`,
      "x-ebay-c-marketplace-id": "EBAY_PL",
    });
    const out = await Promise.all(
      (j.itemSummaries ?? []).map(async (i) => {
        const pln = i.price ? await toPln(Number(i.price.value), i.price.currency) : null;
        return pln && toObservation(q, { title: i.title, price: pln.value, url: i.itemWebUrl ?? null, condition: q.condition === "new" ? "new" : "good" }, this);
      }),
    );
    return out.filter((x): x is MarketObservation => Boolean(x));
  },
};

/** Allegro REST API. GET /offers/listing działa tylko dla aplikacji zweryfikowanych przez Allegro. */
const allegro: MarketProvider = {
  id: "allegro",
  label: "Allegro (oficjalne API)",
  configured: () => integrations().allegro,
  async search(q) {
    const e = env();
    const token = await clientToken("allegro", "https://allegro.pl/auth/oauth/token", e.ALLEGRO_CLIENT_ID!, e.ALLEGRO_CLIENT_SECRET!, { grant_type: "client_credentials" });
    type Item = { id: string; name: string; sellingMode?: { price?: { amount: string; currency: string } } };
    const j = await getJson<{ items?: { promoted?: Item[]; regular?: Item[] } }>("allegro", `https://api.allegro.pl/offers/listing?${new URLSearchParams({ phrase: phrase(q), limit: "60" })}`, {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.allegro.public.v1+json",
    });
    return [...(j.items?.promoted ?? []), ...(j.items?.regular ?? [])].flatMap((i) => {
      const p = i.sellingMode?.price;
      if (!p || p.currency !== "PLN") return [];
      const o = toObservation(q, { title: i.name, price: Number(p.amount), url: `https://allegro.pl/oferta/${i.id}`, condition: null }, this);
      return o ? [o] : [];
    });
  },
};

export const PROVIDERS: MarketProvider[] = [allegro, ebay];
