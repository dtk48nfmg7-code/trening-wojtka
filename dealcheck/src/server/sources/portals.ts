import { env } from "../env";

/**
 * Portale, z których DealCheck nie pobiera ogłoszeń automatycznie.
 * Zasada jest zachowawcza: bez oficjalnego API lub zgody portalu prosimy użytkownika o wklejenie treści.
 * Gdy uzyskasz zgodę, dopisz domenę do DEALCHECK_ALLOWED_PORTALS. robots.txt i tak będzie sprawdzany.
 */
const PORTALS: { domain: string; name: string }[] = [
  { domain: "olx.pl", name: "OLX" },
  { domain: "allegrolokalnie.pl", name: "Allegro Lokalnie" },
  { domain: "allegro.pl", name: "Allegro" },
  { domain: "vinted.pl", name: "Vinted" },
  { domain: "facebook.com", name: "Facebook Marketplace" },
  { domain: "sprzedajemy.pl", name: "Sprzedajemy.pl" },
  { domain: "ebay.pl", name: "eBay" },
  { domain: "ebay.com", name: "eBay" },
];

const matches = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function portalFor(host: string): { name: string; automatic: boolean } | null {
  const p = PORTALS.find((x) => matches(host, x.domain));
  if (!p) return null;
  const allowed = (env().DEALCHECK_ALLOWED_PORTALS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return { name: p.name, automatic: allowed.includes(p.domain) };
}
