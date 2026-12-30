import "server-only";
import { fillFromText } from "@/core/parser";
import { type Listing, listingSchema } from "@/core/types";
import { AppError } from "../errors";
import { extractFacts } from "./extract";
import { portalFor } from "./portals";
import { isAllowed } from "./robots";
import { safeGet } from "./safe-fetch";

export type ImportResult =
  | { status: "ok"; listing: Listing; site: string }
  | { status: "manual"; site: string; reason: string };

const CURRENCIES = ["PLN", "EUR", "USD", "CZK", "GBP"];

export async function importListing(raw: string): Promise<ImportResult> {
  let url = new URL(raw);
  const site = url.hostname.replace(/^www\./, "");
  const manual = (reason: string): ImportResult => ({ status: "manual", site, reason });

  try {
    for (let hop = 0; hop < 4; hop++) {
      const portal = portalFor(url.hostname);
      if (portal && !portal.automatic)
        return manual(`${portal.name} nie udostępnia nam oficjalnego dostępu do ogłoszeń, więc nie pobieramy ich automatycznie.`);

      const robots = await safeGet(new URL("/robots.txt", url).href);
      const missing = robots.status === 404 || robots.status === 410;
      if (!missing && robots.status !== 200) return manual("Strona nie udostępnia automatom zasad dostępu, więc jej nie pobieramy.");
      if (!missing && !isAllowed(robots.body, url.pathname + url.search)) return manual("Strona nie zezwala na automatyczne pobieranie (robots.txt).");

      const res = await safeGet(url.href);
      if (res.status >= 300 && res.status < 400 && res.location) {
        url = new URL(res.location, url);
        continue;
      }
      if (res.status !== 200) return manual(`Strona odrzuciła nasze zapytanie (kod ${res.status}). Nie obchodzimy takich ograniczeń.`);
      if (!res.contentType.includes("html")) return manual("Ten adres nie prowadzi do strony z ogłoszeniem.");

      const f = extractFacts(res.body);
      if (!f.title && !f.description) return manual("Strona nie publikuje danych ogłoszenia w czytelnej postaci.");
      const sources: Listing["sources"] = {};
      const draft: Record<string, unknown> = { url: raw, title: f.title, description: f.description, sources };
      if (f.price !== null && (!f.currency || CURRENCIES.includes(f.currency))) {
        draft.price = f.price;
        draft.currency = f.currency ?? "PLN";
        sources.price = "fetched";
      }
      if (f.condition) { draft.condition = f.condition; sources.condition = "fetched"; }
      if (f.imagesCount) { draft.photosCount = f.imagesCount; sources.photosCount = "fetched"; }
      return { status: "ok", site, listing: fillFromText(listingSchema.parse(draft)) };
    }
    return manual("Strona przekierowuje zbyt wiele razy.");
  } catch (e) {
    if (e instanceof AppError) {
      if (e.code === "bad_url") throw e;
      return manual("Nie udało się połączyć ze stroną ogłoszenia.");
    }
    throw e;
  }
}
