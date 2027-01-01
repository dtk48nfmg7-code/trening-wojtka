import { findDevice, formatStorage } from "./catalog";
import { MIN_SAMPLE } from "./market";
import { SUSPICIOUS_DISCOUNT } from "./risks";
import { formatPct, formatPln, plural } from "./text";
import {
  CONDITION_LABEL,
  type Band,
  type CompletenessItem,
  type Listing,
  type MarketStats,
  type Reason,
  type RiskSignal,
  type Score,
  type ScoreKey,
  type Severity,
} from "./types";

/**
 * System ocen DealCheck. Pełny opis: docs/SCORING.md i strona /metodologia.
 * Zasady: brak informacji daje null (szary), a nie karę; każdy wynik niesie uzasadnienie;
 * Confidence nigdy nie podnosi DealCheck Score, może go tylko wstrzymać.
 */
export const ENGINE_VERSION = "1.1";
export const DEAL_WEIGHTS = { price: 0.4, risk: 0.25, condition: 0.2, completeness: 0.15 } as const;
export const THRESHOLDS = { green: 70, yellow: 45, riskGreen: 30, riskYellow: 60, minConfidence: 35 } as const;
export const CAPS = { critical: 35, high: 64, partial: 69 } as const;
export const RISK_WEIGHTS: Record<Severity, number> = { critical: 0.7, high: 0.4, medium: 0.2, low: 0.08 };
const RISK_BASE = 0.08;

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

export function bandFor(key: ScoreKey, value: number | null): Band {
  if (value === null) return "gray";
  if (key === "risk") return value <= THRESHOLDS.riskGreen ? "green" : value <= THRESHOLDS.riskYellow ? "yellow" : "red";
  // Niska wiarygodność to brak danych, a nie zła oferta, dlatego jest szara, nigdy czerwona.
  if (key === "confidence") return value >= THRESHOLDS.green ? "green" : value >= THRESHOLDS.minConfidence ? "yellow" : "gray";
  return value >= THRESHOLDS.green ? "green" : value >= THRESHOLDS.yellow ? "yellow" : "red";
}

const make = (key: ScoreKey, raw: number | null, summary: string, reasons: Reason[]): Score => {
  const value = raw === null ? null : Math.round(clamp(raw));
  return { key, value, band: bandFor(key, value), summary, reasons };
};

export function priceScore(pricePln: number | null, stats: MarketStats | null): Score {
  if (pricePln === null)
    return make("price", null, "Nie znamy ceny ogłoszenia w złotych.", [{ text: "Podaj cenę, aby ją ocenić." }]);
  if (!stats || stats.deltaPct === null)
    return make("price", null, "Za mało porównywalnych ofert.", [
      { text: `Do oceny ceny potrzebne są co najmniej ${MIN_SAMPLE} podobne oferty z podanym źródłem. DealCheck nie szacuje cen „na oko”.` },
    ]);

  const d = stats.deltaPct;
  const base: Reason = { text: "Cena równa medianie rynku daje 60 punktów", points: 60 };
  const n = `${stats.count} ${plural(stats.count, "podobnej oferty", "podobnych ofert", "podobnych ofert")}`;
  if (Math.abs(d) < 0.005) return make("price", 60, `Cena odpowiada medianie z ${n}.`, [base]);
  if (d < 0) {
    const pts = Math.round(-d * 200);
    const reasons: Reason[] = [base, { text: `${formatPct(d)} poniżej mediany (${formatPln(stats.median)}), po 2 punkty za każdy procent`, points: Math.min(40, pts) }];
    if (d < SUSPICIOUS_DISCOUNT) {
      reasons.push({ text: "Podejrzanie niska cena: wynik ograniczony do 60, a różnica trafia do ryzyka", points: -40 });
      return make("price", 60, `O ${formatPct(d)} taniej od mediany. To więcej niż typowa okazja.`, reasons);
    }
    return make("price", 60 + pts, `O ${formatPct(d)} taniej od mediany z ${n}.`, reasons);
  }
  const pts = Math.round(d * 150);
  return make("price", 60 - pts, `O ${formatPct(d)} drożej od mediany z ${n}.`, [
    base,
    { text: `${formatPct(d)} powyżej mediany (${formatPln(stats.median)}), po 1,5 punktu za każdy procent`, points: -Math.min(60, pts) },
  ]);
}

export function completenessItems(l: Listing): CompletenessItem[] {
  return [
    { key: "price", label: "Cena", present: l.price !== null, weight: 15 },
    { key: "condition", label: "Stan urządzenia", present: l.condition !== null, weight: 15 },
    { key: "model", label: "Dokładny model", present: l.modelId !== null || l.modelText !== "", weight: 10 },
    { key: "storage", label: "Pamięć", present: l.storageGb !== null, weight: 10 },
    { key: "battery", label: "Kondycja baterii", present: l.batteryHealth !== null || l.condition === "new", weight: 10 },
    { key: "lock", label: "Informacja o blokadzie konta", present: l.accountUnlocked !== null, weight: 10 },
    { key: "photos", label: "Co najmniej 4 zdjęcia", present: (l.photosCount ?? 0) >= 4, weight: 10 },
    { key: "description", label: "Opis dłuższy niż 120 znaków", present: l.description.length >= 120, weight: 10 },
    { key: "proof", label: "Dowód zakupu lub gwarancja", present: l.hasProof !== null || l.hasWarranty !== null, weight: 5 },
    { key: "kit", label: "Zawartość zestawu", present: l.hasBox !== null || l.hasCharger !== null, weight: 5 },
  ];
}

export function completenessScore(l: Listing, items: CompletenessItem[]): Score {
  if (!l.title && !l.description && l.price === null)
    return make("completeness", null, "Brak treści ogłoszenia do sprawdzenia.", []);
  const value = items.reduce((s, i) => s + (i.present ? i.weight : 0), 0);
  const missing = items.filter((i) => !i.present);
  return make(
    "completeness",
    value,
    missing.length === 0
      ? "Ogłoszenie zawiera wszystkie informacje, których szukamy."
      : `Brakuje ${missing.length} z ${items.length} informacji. To powód, żeby dopytać, a nie dowód problemu.`,
    items.map((i) => ({ text: i.present ? i.label : `${i.label}: brak`, points: i.present ? i.weight : 0 })),
  );
}

const CONDITION_BASE = { new: 100, like_new: 90, good: 75, fair: 55, damaged: 20 } as const;

export function conditionScore(l: Listing, risks: RiskSignal[]): Score {
  if (l.condition === null)
    return make("condition", null, "Sprzedawca nie określił stanu urządzenia.", [
      { text: "Bez deklaracji sprzedawcy lub oględzin nie oceniamy stanu." },
    ]);
  const reasons: Reason[] = [{ text: `Deklarowany stan: ${CONDITION_LABEL[l.condition].toLowerCase()}`, points: CONDITION_BASE[l.condition] }];
  let v: number = CONDITION_BASE[l.condition];
  const add = (text: string, points: number) => {
    reasons.push({ text, points });
    v += points;
  };
  if (l.batteryHealth !== null) {
    const b = l.batteryHealth;
    if (b >= 90) add(`Bateria ${b}%: bez zastrzeżeń`, 0);
    else if (b >= 85) add(`Bateria ${b}%: normalne zużycie`, -4);
    else if (b >= 80) add(`Bateria ${b}%: wymiana może być potrzebna w ciągu roku`, -10);
    else add(`Bateria ${b}%: do wymiany`, -20);
  }
  if (l.repaired) add("Telefon był naprawiany", -8);
  const has = (id: string) => risks.some((r) => r.id === id);
  if (has("biometrics")) add("Niesprawna biometria", -20);
  if (has("moisture")) add("Kontakt z cieczą", -25);
  if (has("non-original")) add("Nieoryginalne części", -8);
  if (has("defect")) add("Usterka opisana przez sprzedawcę", -12);
  if (has("parts-only") && l.condition !== "damaged") add("Sprzedawany na części lub do naprawy", -40);
  return make("condition", v, `Deklarowany stan: ${CONDITION_LABEL[l.condition].toLowerCase()}. Potwierdź go podczas oględzin.`, reasons);
}

export function riskScore(l: Listing, risks: RiskSignal[]): Score {
  if (l.title.length + l.description.length < 40 && risks.length === 0)
    return make("risk", null, "Za mało treści, żeby szukać sygnałów ostrzegawczych.", []);
  const reasons: Reason[] = [{ text: "Punkt wyjścia: żaden zakup od nieznajomego nie jest wolny od ryzyka", points: RISK_BASE * 100 }];
  let safe = 1 - RISK_BASE;
  for (const r of risks) {
    const before = 1 - safe;
    safe *= 1 - RISK_WEIGHTS[r.severity];
    reasons.push({ text: r.title, points: Math.round((1 - safe - before) * 100) });
  }
  let risk = 1 - safe;
  const ease = (text: string) => {
    const next = risk * 0.9;
    reasons.push({ text, points: -Math.max(1, Math.round((risk - next) * 100)) });
    risk = next;
  };
  if (l.pickupPossible) ease("Możliwy odbiór osobisty i sprawdzenie na miejscu");
  if (l.hasProof) ease("Sprzedawca deklaruje dowód zakupu");
  if (l.hasWarranty) ease("Sprzedawca deklaruje gwarancję");
  const c = risks.length;
  return make(
    "risk",
    risk * 100,
    c === 0
      ? "Nie znaleźliśmy sygnałów ostrzegawczych w treści. To nie jest gwarancja bezpieczeństwa."
      : `Znaleziono ${c} ${plural(c, "sygnał", "sygnały", "sygnałów")}. Najważniejszy: ${risks[0].title.toLowerCase()}.`,
    reasons,
  );
}

export function confidenceScore(l: Listing, stats: MarketStats | null): Score {
  const reasons: Reason[] = [];
  let v = 0;
  const add = (ok: boolean, yes: string, no: string, points: number) => {
    reasons.push({ text: ok ? yes : no, points: ok ? points : 0 });
    if (ok) v += points;
  };
  add(findDevice(l.modelId) !== null, "Model rozpoznany w katalogu", "Model spoza katalogu lub nieznany", 20);
  add(l.storageGb !== null, "Znana wersja pamięci", "Nieznana wersja pamięci", 10);
  add(l.price !== null, "Znana cena", "Nieznana cena", 10);
  add(l.condition !== null, "Zadeklarowany stan", "Brak deklaracji stanu", 10);
  const textPts = Math.round(Math.min(1, l.description.length / 300) * 15);
  reasons.push({ text: `Treść ogłoszenia: ${l.description.length} znaków`, points: textPts });
  v += textPts;
  const n = stats?.count ?? 0;
  const marketPts = n >= 10 ? 25 : n >= 5 ? 18 : n >= MIN_SAMPLE ? 10 : 0;
  reasons.push({ text: n ? `Porównanie z ${n} ${plural(n, "ofertą", "ofertami", "ofertami")}` : "Brak próby rynkowej", points: marketPts });
  v += marketPts;
  const src = Object.values(l.sources);
  const confirmed = src.filter((s) => s === "user" || s === "fetched").length;
  const srcPts = src.length ? Math.round((confirmed / src.length) * 10) : 0;
  reasons.push({ text: `Dane potwierdzone przez Ciebie lub pobrane ze strony: ${confirmed} z ${src.length}`, points: srcPts });
  v += srcPts;
  return make(
    "confidence",
    v,
    v >= THRESHOLDS.green ? "Solidne podstawy do oceny." : v >= THRESHOLDS.minConfidence ? "Podstawy wystarczające, ale niepełne." : "Zbyt mało danych, żeby wydać ocenę.",
    reasons,
  );
}

const WEIGHT_LABEL = { price: "Cena", risk: "Bezpieczeństwo (100 − ryzyko)", condition: "Stan", completeness: "Kompletność" } as const;

export function dealScore(s: Record<Exclude<ScoreKey, "deal">, Score>, risks: RiskSignal[]): { score: Score; partial: boolean } {
  const parts = (Object.keys(DEAL_WEIGHTS) as (keyof typeof DEAL_WEIGHTS)[]).flatMap((k) => {
    const v = s[k].value;
    return v === null ? [] : [{ k, w: DEAL_WEIGHTS[k], v: k === "risk" ? 100 - v : v }];
  });
  const has = (k: string) => parts.some((p) => p.k === k);
  if ((s.confidence.value ?? 0) < THRESHOLDS.minConfidence || !has("risk") || !(has("price") || has("condition"))) {
    return {
      partial: true,
      score: make("deal", null, "Nie wydajemy oceny, bo mamy za mało danych.", [
        { text: `Potrzebujemy treści ogłoszenia, ceny z porównaniem lub stanu oraz Confidence Score co najmniej ${THRESHOLDS.minConfidence}.` },
      ]),
    };
  }
  const sum = parts.reduce((a, p) => a + p.w, 0);
  let v = parts.reduce((a, p) => a + (p.w / sum) * p.v, 0);
  const reasons: Reason[] = parts.map((p) => ({
    text: `${WEIGHT_LABEL[p.k]}: ${p.v} × ${Math.round((p.w / sum) * 100)}%`,
    points: Math.round((p.w / sum) * p.v),
  }));
  const partial = !has("price");
  const cap = (limit: number, text: string) => {
    if (v <= limit) return;
    reasons.push({ text, points: Math.round(limit - v) });
    v = limit;
  };
  if (partial) cap(CAPS.partial, `Bez porównania cen wynik nie może przekroczyć ${CAPS.partial}`);
  if (risks.some((r) => r.severity === "high")) cap(CAPS.high, `Poważny sygnał ryzyka ogranicza wynik do ${CAPS.high}`);
  if (risks.some((r) => r.severity === "critical")) cap(CAPS.critical, `Krytyczny sygnał ryzyka ogranicza wynik do ${CAPS.critical}`);
  return {
    partial,
    score: make("deal", v, partial ? "Ocena częściowa: bez porównania cen." : "Ocena łączy cenę, stan, ryzyko i kompletność.", reasons),
  };
}

export const describeProduct = (l: Listing) => {
  const d = findDevice(l.modelId);
  const name = d?.name ?? (l.modelText || l.title.slice(0, 60) || "Nierozpoznany telefon");
  return l.storageGb && !name.includes("GB") ? `${name} ${formatStorage(l.storageGb)}` : name;
};
