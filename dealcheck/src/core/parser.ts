import { recognizeDevice } from "./catalog";
import { ACCOUNT_LOCK } from "./risks";
import { findHits, normalize } from "./text";
import type { Condition, Listing } from "./types";

export type ParsedFacts = Partial<
  Omit<Listing, "url" | "title" | "description" | "comparables" | "sources" | "photosCount" | "modelText">
>;

/** true / false, gdy tekst mówi wprost; null, gdy milczy lub sam sobie przeczy. */
function tri(original: string, norm: string, positive: RegExp, negative?: RegExp): boolean | null {
  let yes = false;
  let no = negative ? findHits(original, norm, negative).some((h) => !h.negated && !h.unsure) : false;
  for (const h of findHits(original, norm, positive)) {
    if (h.unsure) continue;
    if (h.negated) no = true;
    else yes = true;
  }
  return yes === no ? null : yes;
}

const COLORS: [RegExp, string][] = [
  [/(space gray|space grey|gwiezdna szarosc)/, "Gwiezdna szarość"],
  [/(midnight|polnoc)\b/, "Północ"],
  [/(starlight|ksiezycowa poswiata)/, "Księżycowa poświata"],
  [/\b(graphite|grafitow\w+|grafit)\b/, "Grafitowy"],
  [/\b(czarn\w+|black)\b/, "Czarny"],
  [/\b(bial\w+|white)\b/, "Biały"],
  [/\b(niebiesk\w+|blue|granatow\w+)\b/, "Niebieski"],
  [/\b(zielon\w+|green)\b/, "Zielony"],
  [/\b(fioletow\w+|purple)\b/, "Fioletowy"],
  [/\b(rozow\w+|pink)\b/, "Różowy"],
  [/\b(zlot\w+|gold)\b/, "Złoty"],
  [/\b(srebrn\w+|silver)\b/, "Srebrny"],
];

const CONDITIONS: [RegExp, Condition][] = [
  [/(na czesci|uszkodzon\w+|nie wlacza sie|rozbit\w+|pekniet\w+ (?:ekran|wyswietlacz|szyb\w+)|pekniet\w+ (?:tyl|plec\w+|klapk\w+|obudow\w+)|zbit\w+ (?:ekran|wyswietlacz|szyb\w+)|(?:ekran|wyswietlacz|szyb\w+|tyl|plec\w+|klapk\w+) (?:jest )?(?:pekniet|zbit)\w+)/, "damaged"],
  [/(fabrycznie now\w+|nowy,? (?:nieuzywan\w+|zafoliowan\w+|nierozpakowan\w+)|zafoliowan\w+|nierozpakowan\w+|zaplombowan\w+|stan:? now\w+)/, "new"],
  [/(jak now\w+|stan idealn\w+|idealn\w+ stan\w*|perfekcyjn\w+ stan|stan perfekcyjn\w+|stan igla|(?:bez|brak)(?: \w+)? sladow (?:uzytkowania|uzywania))/, "like_new"],
  [/(widoczn\w+ slad\w+|liczn\w+ rys\w+|(?<!normaln\w{0,3} )slady uzytkowania|porysowan\w+|poobijan\w+|stan dostateczn\w+)/, "fair"],
  [/((?:bardzo )?dobr\w+ stan\w*|stan:? (?:bardzo )?dobr\w+|normaln\w+ slad\w+|stan bdb)/, "good"],
];

const PRICE = /(?:cena:?\s*)?(?<![\d.,])(\d{1,3}(?:[ .\u00a0]\d{3})+|\d{3,5})(?:[,.]\d{2})?\s*(zl|zlotych|zlote|pln|eur|€)(?![a-z])/g;

/** „Cena 1500” bez waluty. Ceny nowego telefonu i zakupu nie bierzemy. */
const BARE_PRICE = /\bcen[aę]\s?(?:to|:|-|=)?\s?(\d{1,2}[ .\u00a0]\d{3}|\d{3,5})(?![\d%]|[ .]?\d|\s?(?:gb|tb|eur|€|usd|\$|czk|gbp|£))/;
/** „iPhone 14 Pro 128” bez „GB”: liczba musi stać zaraz po nazwie modelu. */
const BARE_STORAGE = /\b(?:(?:iphone|pixel|xiaomi|galaxy) ?\w{1,3}|s2\d|a\d\d|pro|max|plus|ultra|mini|fe|xl|(?:flip|fold) ?\d)\+?,? (64|128|256|512)\b(?!\s?(?:%|zl|pln|eur|mah|,\d))|\b(64|128|256|512) (?:pamieci|wbudowan\w+)|\bpamiec\w*:? (64|128|256|512)\b/;
const BARE_BATTERY = /\b(?:kondycj\w+(?: bateri\w+| akumulator\w*)?|bateri\w+|akumulator\w*) ?(?:na poziomie|to|ma|:|-|=)? ?(\d{2,3})(?!\d|[.,]\d|\s?(?:%|mah|h\b|godz|dni|min|zl|cykl))/;

/** Treść, która zaczyna się od akcesorium lub części, a model podaje tylko jako „do czego pasuje”. */
const ACCESSORY_LEAD = /\b(etui|case|cover|szklo|folia|pokrowiec|ladowarka|kabel|adapter|pudelko|klapka|atrapa|plyta glowna|tasma|uchwyt)\b|\b(?:plecki|wyswietlacz|ekran|lcd|bateria|akumulator|obudowa|aparat) (?:(?:oryginaln\w+|now\w|lcd|oled|apple) )*(?:(?:do|na|dla) )?(?=i ?phone|galaxy|samsung|pixel|xiaomi|apple)/;
export function looksLikeAccessory(title: string): boolean {
  const n = normalize(title);
  const device = n.search(/\b(?:i ?phone|galaxy|samsung|pixel|xiaomi)/);
  const lead = ACCESSORY_LEAD.exec(n);
  if (device < 1 || !lead || lead.index > device) return false;
  const between = n.slice(lead.index, device);
  return !/\b(?:telefon|smartfon|sprzedam|oraz|i|plus|gratis)\b|[+,]/.test(`${n.slice(0, lead.index).replace(/sprzedam/, "")}${between}`);
}

export function parseListingText(text: string): ParsedFacts {
  const n = normalize(text);
  const out: ParsedFacts = {};

  const device = recognizeDevice(n);
  if (device) out.modelId = device.id;

  // „8/256” to RAM/pamięć; samo „256 GB” to pamięć. RAM (≤ 24 GB) pomijamy.
  const combo = /\b(?:4|6|8|12|16|24)\s?(?:gb)?\s?\/\s?(64|128|256|512|1024|1\s?tb)\b/.exec(n);
  const tb = /\b([12])\s?tb\b/.exec(n);
  const gb = /\b(64|128|256|512)\s?(?:gb|g)\b/.exec(n);
  if (combo) out.storageGb = combo[1].includes("tb") ? 1024 : Number(combo[1]);
  else if (gb) out.storageGb = Number(gb[1]);
  else if (tb) out.storageGb = Number(tb[1]) * 1024;
  else {
    const bare = BARE_STORAGE.exec(n);
    if (bare) out.storageGb = Number(bare[1] ?? bare[2] ?? bare[3]);
  }

  const prices = [...n.matchAll(PRICE)].map((m) => ({
    value: Number(m[1].replace(/[ .\u00a0]/g, "")),
    currency: m[2] === "eur" || m[2] === "€" ? ("EUR" as const) : ("PLN" as const),
    labelled: m[0].startsWith("cena"),
  }));
  const chosen = prices.find((p) => p.labelled) ?? prices.find((p) => p.value >= 100);
  if (chosen && chosen.value > 0) {
    out.price = chosen.value;
    out.currency = chosen.currency;
  } else {
    const bare = BARE_PRICE.exec(n);
    if (bare) {
      out.price = Number(bare[1].replace(/[ .\u00a0]/g, ""));
      out.currency = "PLN";
    }
  }

  const battery =
    /(?:bateri\w+|akumulator\w*|kondycj\w+|battery)[^.\n%]{0,40}?(\d{2,3})\s?(?:%|proc)/.exec(n) ??
    /(\d{2,3})\s?(?:%|proc\w*)\s?(?:kondycj\w+|bateri\w+|akumulator\w*)/.exec(n) ??
    BARE_BATTERY.exec(n);
  if (battery && Number(battery[1]) >= 40 && Number(battery[1]) <= 100) out.batteryHealth = Number(battery[1]);

  for (const [re, name] of COLORS) if (re.test(n)) { out.color = name; break; }
  for (const [re, c] of CONDITIONS) {
    if (findHits(text, n, re).some((h) => !h.negated && !h.unsure)) { out.condition = c; break; }
  }

  // „Używany” nie mówi, w jakim stanie, więc stan zostaje nieznany. Wiemy tylko, że nie jest nowy.
  out.isUsed = tri(text, n, /\b(uzywan(?:y|a|e|ego|ej)|po ?leasingow\w+|slad\w* uzytkowania)\b/, /\bnieuzywan\w+/);

  out.hasBox = tri(text, n, /\b(pudelk\w+|oryginaln\w+ opakowani\w+|karton\w*|pelny zestaw|komplet\w*(?= zestaw))\b/, /\b(sam telefon|tylko telefon)\b/);
  out.hasCharger = tri(text, n, /\b(ladowark\w+|zasilacz\w*)\b/, /\b(sam telefon|tylko telefon)\b/);
  out.hasProof = tri(text, n, /\b(paragon\w*|faktur\w+|dowod\w* zakupu|fv ?23)\b/);
  out.hasWarranty = tri(text, n, /\b(gwarancj\w+|applecare\w*)\b(?! rozruchow)/);
  if (/\b(po gwarancji|gwarancj\w+ (?:sie )?(?:minela|wygasla|skonczyla))\b/.test(n)) out.hasWarranty = false;
  out.imeiShown = tri(text, n, /\bimei\b/);
  out.pickupPossible = tri(text, n, /\b(odbior\w* osobist\w+|mozliw\w+ odbior\w*|spotkani\w+|na miejscu)\b/, /\b(tylko wysylk\w+|wylacznie wysylk\w+)\b/);

  const certain = (re: RegExp) => findHits(text, n, re).filter((h) => !h.unsure);
  const saysLocked = certain(ACCOUNT_LOCK).some((h) => !h.negated);
  const saysUnlocked =
    certain(/\b(?:blokad\w*|zablokowan\w+|frp)\b(?! (?:sim|operator|sieci|na (?:siec|operator)))/).some((h) => h.negated) ||
    certain(/(?:\b(?:bez|brak|wolny od) (?:konta )?(?:icloud\w*|apple id|find my|znajdz moj|google)|\bbez konta?\b|\bwylogowan\w+|\bodblokowan\w+ (?:z )?(?:icloud\w*|konta)|czysty icloud|icloud czyst\w+)/).some((h) => !h.negated);
  out.accountUnlocked = saysLocked === saysUnlocked ? null : saysUnlocked;

  const sim = tri(text, n, /\b(sim ?lock\w*)\b/);
  out.simUnlocked = sim === null ? null : !sim;
  if (/\b(wszystkie sieci|kazda siec|kazdej sieci)\b/.test(n) && out.simUnlocked === null) out.simUnlocked = true;

  out.repaired = tri(
    text,
    n,
    /\b((?:wymienion\w+|wymienian\w+|wymiana|wymianie) (?:\w+ )?(?:ekran\w*|wyswietlacz\w*|bateri\w+|szyb\w+|plec\w+|klapk\w+)|(?:ekran\w*|wyswietlacz\w*|bateri\w+|szyb\w+) (?:byl\w* |zostal\w* )?wymienian\w+|(?:ekran\w*|wyswietlacz\w*|bateri\w+|szyb\w+) (?:byl\w* |zostal\w* )?wymienion\w+|naprawian\w+|serwisowan\w+|zamiennik\w*)\b/,
    /\b(wszystko oryginaln\w+|oryginaln\w+ czesci|nie(?:naprawian|otwieran|serwisowan|rozbieran)\w+|nie otwieran\w+)\b/,
  );

  // Usuń wartości, o których tekst milczy: „nie wiadomo” zostaje null w domyślnych danych.
  for (const k of Object.keys(out) as (keyof ParsedFacts)[]) if (out[k] === null || out[k] === undefined) delete out[k];
  return out;
}

/** Uzupełnia puste pola danymi z tekstu. Nigdy nie nadpisuje tego, co już wiadomo. */
export function fillFromText(listing: Listing): Listing {
  const facts = parseListingText(`${listing.title}\n${listing.description}`);
  const next: Listing = { ...listing, sources: { ...listing.sources } };
  for (const [k, v] of Object.entries(facts)) {
    // Użytkownik sam wybrał „nie wiem”: szanujemy to, zamiast wracać do odczytu z tekstu.
    if (next.sources[k] === "user") continue;
    const cur = (next as Record<string, unknown>)[k];
    if (k === "currency") {
      if (listing.price === null) next.currency = v as Listing["currency"];
    } else if (cur === null || cur === "") {
      (next as Record<string, unknown>)[k] = v;
      next.sources[k] = "parsed";
    }
  }
  return next;
}

/** Cofa wartości odczytane z tekstu, żeby po zmianie treści można je było odczytać od nowa. */
export function withoutParsed(listing: Listing): Listing {
  const next: Listing = { ...listing, sources: {} };
  for (const [k, origin] of Object.entries(listing.sources)) {
    if (origin === "parsed") (next as Record<string, unknown>)[k] = k === "color" ? "" : null;
    else next.sources[k] = origin;
  }
  return next;
}
