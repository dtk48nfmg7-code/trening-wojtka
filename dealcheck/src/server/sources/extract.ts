export interface PageFacts {
  title: string;
  description: string;
  price: number | null;
  currency: string | null;
  condition: "new" | null;
  imagesCount: number | null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]{1,6}|[a-z]{2,6});/gi, (all, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
    const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
export const toText = (s: string) =>
  decode(s.replace(/<(br|\/p|\/li|\/div)[^<>]{0,200}>/gi, "\n").replace(/<[^<>]{0,2000}>/g, " "))
    .replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();

/** Czyta wyłącznie dane, które strona sama publikuje dla maszyn: JSON-LD i znaczniki meta. */
export function extractFacts(html: string): PageFacts {
  const meta = new Map<string, string>();
  for (const m of html.matchAll(/<meta\s([^<>]{1,4000})>/gi)) {
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(m[1])?.[1]?.toLowerCase();
    const val = /content\s*=\s*"([^"]*)"/i.exec(m[1])?.[1] ?? /content\s*=\s*'([^']*)'/i.exec(m[1])?.[1];
    if (key && val && !meta.has(key)) meta.set(key, decode(val));
  }
  const product = findProduct(html);
  const offer = one(product?.offers);
  const spec = one(offer?.priceSpecification);
  const rawPrice = offer?.price ?? offer?.lowPrice ?? spec?.price ?? meta.get("product:price:amount") ?? meta.get("og:price:amount") ?? meta.get("price");
  const num = Number(String(rawPrice ?? "").replace(/\s/g, "").replace(",", "."));
  const images = product?.image;
  return {
    title: toText(str(product?.name) ?? meta.get("og:title") ?? /<title[^<>]{0,200}>([^<]{1,300})/i.exec(html)?.[1] ?? "").slice(0, 200),
    description: toText(str(product?.description) ?? meta.get("og:description") ?? meta.get("description") ?? "").slice(0, 12_000),
    price: num > 0 && num <= 100_000 ? num : null,
    currency: str(offer?.priceCurrency) ?? str(spec?.priceCurrency) ?? meta.get("product:price:currency") ?? meta.get("og:price:currency") ?? null,
    condition: /NewCondition/.test(str(offer?.itemCondition) ?? str(product?.itemCondition) ?? "") ? "new" : null,
    imagesCount: Array.isArray(images) ? Math.min(100, images.length) : null,
  };
}

type Json = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const one = (v: unknown): Json | null => {
  const x = Array.isArray(v) ? v[0] : v;
  return x && typeof x === "object" ? (x as Json) : null;
};

function findProduct(html: string): Json | null {
  const re = /<script[^<>]{0,300}application\/ld\+json[^<>]{0,300}>/gi;
  for (const m of html.matchAll(re)) {
    const start = m.index + m[0].length;
    const end = html.indexOf("</script", start);
    if (end === -1) break;
    try {
      const queue: unknown[] = [JSON.parse(html.slice(start, end))];
      for (let i = 0; i < queue.length && i < 200; i++) {
        const x = queue[i];
        if (Array.isArray(x)) queue.push(...x);
        else if (x && typeof x === "object") {
          const o = x as Json;
          const types = ([] as unknown[]).concat(o["@type"] ?? []);
          if (types.some((t) => t === "Product" || t === "IndividualProduct")) return o;
          if (o["@graph"]) queue.push(o["@graph"]);
          if (o.mainEntity) queue.push(o.mainEntity);
        }
      }
    } catch {
      /* Uszkodzony JSON-LD pomijamy: zostają znaczniki meta. */
    }
  }
  return null;
}
