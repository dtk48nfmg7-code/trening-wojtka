/** Mapowanie znak w znak: indeksy w tekście znormalizowanym odpowiadają oryginałowi. */
export function normalize(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "ł" || ch === "Ł") out += "l";
    else {
      const base = ch.normalize("NFD")[0].toLowerCase();
      out += base.length === 1 ? (/\s/.test(base) ? " " : base) : ch;
    }
  }
  return out;
}

const NEGATION = /(?:^|[^a-z])(bez|brak|nie|nigdy|zadn\w*|wolny od|zero|ani)(?=[^a-z])[^.!?;]{0,24}$/;

export interface Hit {
  negated: boolean;
  quote: string;
}

/** Szuka wzorca w tekście i rozpoznaje przeczenie tuż przed nim („bez blokady iCloud”). */
export function findHits(original: string, normalized: string, re: RegExp): Hit[] {
  const hits: Hit[] = [];
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  for (const m of normalized.matchAll(g)) {
    const at = m.index;
    hits.push({
      negated: NEGATION.test(normalized.slice(Math.max(0, at - 40), at)),
      quote: quoteAround(original, at, m[0].length),
    });
    if (hits.length >= 20) break;
  }
  return hits;
}

function quoteAround(text: string, at: number, len: number): string {
  const from = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 28)) + 1);
  const endSpace = text.indexOf(" ", Math.min(text.length, at + len + 28));
  const to = endSpace === -1 ? text.length : endSpace;
  const body = text.slice(from, to).replace(/\s+/g, " ").trim();
  return `${from > 0 ? "…" : ""}${body}${to < text.length ? "…" : ""}`;
}

const pln = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0, useGrouping: true });
export const formatPln = (n: number) => `${pln.format(Math.round(n)).replace(/\s/g, "\u00a0")}\u00a0zł`;
export const formatPct = (x: number) => `${Math.abs(Math.round(x * 100))}%`;

/** Polska odmiana: plural(3, "oferta", "oferty", "ofert") → „oferty”. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const d = n % 10;
  const h = n % 100;
  return d >= 2 && d <= 4 && !(h >= 12 && h <= 14) ? few : many;
}
