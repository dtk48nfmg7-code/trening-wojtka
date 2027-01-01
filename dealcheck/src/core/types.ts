import { z } from "zod";

/** Kto podał daną wartość. Od tego zależy Confidence Score i opis w raporcie. */
export const factSourceSchema = z.enum(["user", "parsed", "fetched", "ai"]);
export type FactSource = z.infer<typeof factSourceSchema>;

export const conditionSchema = z.enum(["new", "like_new", "good", "fair", "damaged"]);
export type Condition = z.infer<typeof conditionSchema>;

export const CONDITION_LABEL: Record<Condition, string> = {
  new: "Nowy",
  like_new: "Jak nowy",
  good: "Dobry",
  fair: "Widoczne ślady użytkowania",
  damaged: "Uszkodzony",
};

const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, "Podaj pełny adres zaczynający się od https://");

const tri = z.boolean().nullable().default(null);
const price = z.number().positive().max(100_000);

export const comparableSchema = z.object({
  title: z.string().trim().max(160).default(""),
  price,
  url: httpUrl.nullable().default(null),
});
export type ComparableInput = z.infer<typeof comparableSchema>;

/** Dane ogłoszenia, na których pracuje silnik. null zawsze znaczy „nie wiadomo”, nigdy „nie”. */
export const listingSchema = z.object({
  url: httpUrl.nullable().default(null),
  title: z.string().trim().max(200).default(""),
  description: z.string().trim().max(12_000).default(""),
  price: price.nullable().default(null),
  currency: z.enum(["PLN", "EUR", "USD", "CZK", "GBP"]).default("PLN"),
  modelId: z.string().max(60).nullable().default(null),
  modelText: z.string().trim().max(80).default(""),
  storageGb: z.number().int().positive().max(4096).nullable().default(null),
  color: z.string().trim().max(40).default(""),
  condition: conditionSchema.nullable().default(null),
  /** Treść mówi „używany”, ale nie określa stanu. Zawęża porównanie cen do używanych. */
  isUsed: tri,
  batteryHealth: z.number().int().min(1).max(100).nullable().default(null),
  hasBox: tri,
  hasCharger: tri,
  hasProof: tri,
  hasWarranty: tri,
  accountUnlocked: tri,
  simUnlocked: tri,
  repaired: tri,
  imeiShown: tri,
  pickupPossible: tri,
  photosCount: z.number().int().min(0).max(100).nullable().default(null),
  comparables: z.array(comparableSchema).max(12).default([]),
  sources: z.record(z.string(), factSourceSchema).default({}),
});
export type Listing = z.infer<typeof listingSchema>;
export type ListingDraft = z.input<typeof listingSchema>;

export type Band = "green" | "yellow" | "red" | "gray";

export const BAND_LABEL: Record<Band, string> = {
  green: "Oferta wygląda korzystnie",
  yellow: "Wymaga ostrożności i weryfikacji",
  red: "Istotne sygnały ostrzegawcze",
  gray: "Za mało danych do oceny",
};

export type ScoreKey = "deal" | "price" | "completeness" | "condition" | "risk" | "confidence";

export interface Reason {
  text: string;
  /** Wpływ na wynik w punktach; brak = informacja bez wpływu. */
  points?: number;
}

export interface Score {
  key: ScoreKey;
  value: number | null;
  band: Band;
  summary: string;
  reasons: Reason[];
}

export type Severity = "critical" | "high" | "medium" | "low";

export interface RiskSignal {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  /** Dosłowny cytat z ogłoszenia, jeżeli sygnał pochodzi z treści. */
  quote?: string;
}

export interface MarketObservation {
  price: number;
  title: string;
  url: string | null;
  source: string;
  sourceId: "user" | "dealcheck" | "ebay" | "allegro" | "demo";
  observedAt: string;
  condition: Condition | null;
  storageGb: number | null;
}

export interface MarketStats {
  count: number;
  median: number;
  mean: number;
  min: number;
  max: number;
  /** Różnica ceny ogłoszenia względem mediany: -0.12 = 12% taniej. */
  deltaPct: number | null;
  observations: MarketObservation[];
  rejected: number;
}

export interface MarketResult {
  stats: MarketStats | null;
  /** Co zrobiło każde źródło, także gdy nic nie zwróciło. */
  sources: { id: string; label: string; status: "ok" | "empty" | "not_configured" | "error"; note: string }[];
}

export interface CompletenessItem {
  key: string;
  label: string;
  present: boolean;
  weight: number;
}

export interface SpecRow {
  label: string;
  value: string;
  origin: "listing" | "catalog";
}

export interface Report {
  engineVersion: string;
  createdAt: string;
  demo: boolean;
  headline: string;
  summary: string;
  recommendation: { band: Band; title: string; body: string; steps: string[] };
  scores: Record<ScoreKey, Score>;
  partial: boolean;
  listing: Listing;
  product: { name: string; recognized: boolean; specs: SpecRow[]; notes: string[] };
  market: MarketResult;
  completeness: CompletenessItem[];
  risks: RiskSignal[];
  pros: string[];
  cons: string[];
  questions: { text: string; why: string }[];
}
