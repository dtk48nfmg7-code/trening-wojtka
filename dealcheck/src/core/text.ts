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

/** Granice zdania: przeczenie nigdy nie przechodzi do następnego zdania, wiersza ani członu po myślniku. */
const HARD_BREAK = /[.!?;()|•\n\r]| [-–—] /g;
const NEGATOR = /(?:^|[^a-z0-9])(bez|brak|nie|nigdy|zadn\w*|wolny od|zero|ani)(?=[^a-z])/g;
/** Najdalej tyle znaków może dzielić przeczenie od słowa, którego dotyczy. */
const REACH = 24;
/** W wyliczeniu („nie posiada pudełka, paragonu oraz gwarancji”) zasięg jest dłuższy. */
const LIST_REACH = 60;
/** Słowa, po których zaczyna się nowa myśl: „bez pudełka, ale z ładowarką”, „bez pudełka mam ładowarkę”. */
const TURN = /(?:^|[^a-z])(?:ale|lecz|jednak|natomiast|za to|tylko|oprocz|poza)(?=[^a-z])|[a-z,] (?:mam|posiadam|jest|dodaje|dorzucam|dolaczam)(?=[^a-z])|[^a-z](?:zdj[ae][ct]\w*|usun[ai]\w+|sciag\w+|wylogowa\w+)(?=[^a-z])/;
/**
 * Przecinek i „i” przenoszą przeczenie tylko w wyliczeniu, a zdradza je dopełniacz:
 * „bez pudełka, ładowarki” = brak obu, ale „bez pudełka, ładowarka w zestawie” = ładowarka jest.
 */
const LISTED = /^(?:blokad|blokady|sim ?locka|frp|ladowarki|ladowarek|zasilacza|pudelka|oryginalnego opakowania|kartonu|paragonu|faktury|dowodu|gwarancji|applecare|usterek|usterki|pekniec|pekniecia|martwych|plam|wypalen|wypalenia|napraw|wymiany|zamiennikow|nieoryginalnych|wilgoci|zalan|zalania|przedplat|przedplaty|zaliczek|zaliczki|zadatku|replik|odbioru)(?![a-z])/;
const LISTED_VERB = /^(?:zalan|naprawian|serwisowan|wymienian|otwieran)[a-z]{1,3}(?![a-z])/;
const AFTER = /^(?: ?[:–—-] ?(?:brak|nie ma|nie mam|nie posiadam|nie)| (?:brak|nie ma|nie mam|nie posiadam|tez nie|rowniez nie|nie byl[aoy]?|nie jest|nie (?:biore|chce|wymagam|przyjmuje|potrzebuje))(?: w (?:zestawie|komplecie))?)(?= ?(?:[.,;!?()\n\r]|$))/;
const DOUBT = /(?:^|[^a-z])(?:nie wiem|nie pamietam|nie jestem pew\w+|nie mam pewnosci|nie sprawdzal\w*)[^,]*$/;
/** „Nie wysyłam bez zaliczki” znaczy, że zaliczka jest wymagana. */
const DOUBLE = /(?:^|[^a-z])nie (?:wysyl\w+|wysle|nadaj\w+|sprzed\w+|rezerwuj\w+|odklad\w+|wydaj\w+|realizuj\w+)(?: \w+)?$/;

export interface Hit {
  negated: boolean;
  /** Sprzedawca pisze, że nie wie: to ani „tak”, ani „nie”. */
  unsure: boolean;
  /** Dopasowany fragment w postaci znormalizowanej. */
  match: string;
  quote: string;
}

/** „Blokada zdjęta” to brak blokady. */
const LOCK = /^(?:blokad|sim ?lock|icloud lock)/;
const REMOVED = "(?:zdjet|usuniet|sciagniet)[a-z]{1,2}";
const REMOVED_BEFORE = new RegExp(`(?:^|[^a-z])(?<!nie )${REMOVED} (?:blokad[ae] )?$`);
const REMOVED_AFTER = new RegExp(`^(?: (?!nie )[a-z]+)? (?:jest |zostala? )?${REMOVED}(?![a-z])`);

function isNegated(clause: string, match: string, rest: string): boolean {
  if (AFTER.test(rest)) return true;
  if (LOCK.test(match) && (REMOVED_BEFORE.test(clause) || REMOVED_AFTER.test(rest))) return true;
  const last = [...clause.matchAll(NEGATOR)].at(-1);
  if (!last) return false;
  const end = last.index + last[0].length;
  const between = clause.slice(end);
  if (between.length > LIST_REACH || TURN.test(between)) return false;
  const word = last[1];
  const strong = word !== "nie" && word !== "nigdy";
  if (word === "bez" && DOUBLE.test(clause.slice(0, last.index))) return false;
  if (strong && / (?:z|ze) /.test(between)) return false;
  const separators = [...between.matchAll(/,| (?:i|oraz|a|lub|czy) /g)];
  if ((separators[0]?.index ?? between.length) > REACH) return false;
  if (!separators.length) return true;
  const tail = between.slice(separators.at(-1)!.index + separators.at(-1)![0].length).trim();
  const middle = between.slice(separators[0].index, separators.at(-1)!.index).split(/,| (?:i|oraz|a|lub|czy) /);
  if (between.length > REACH && middle.some((x) => x.trim() && !LISTED.test(x.trim()))) return false;
  if (tail.split(" ").filter(Boolean).length > 2) return false;
  return LISTED.test(match) || (!strong && LISTED_VERB.test(match));
}

/** Szuka wzorca w tekście i rozpoznaje przeczenie w tym samym członie zdania („bez blokady iCloud”). */
export function findHits(original: string, normalized: string, re: RegExp): Hit[] {
  const hits: Hit[] = [];
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  // Normalizacja zamienia końce wierszy na spacje, a tu są granicą zdania. Długość się nie zmienia.
  const text = normalized.replace(/ /g, (ch, i: number) => (original[i] === "\n" || original[i] === "\r" ? "\n" : ch));
  for (const m of normalized.matchAll(g)) {
    const at = m.index;
    const before = text.slice(Math.max(0, at - 80), at);
    const cut = [...before.matchAll(HARD_BREAK)].at(-1);
    const clause = cut ? before.slice(cut.index + cut[0].length) : before;
    hits.push({
      negated: isNegated(clause, m[0], text.slice(at + m[0].length, at + m[0].length + 24)),
      unsure: DOUBT.test(clause),
      match: m[0],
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
