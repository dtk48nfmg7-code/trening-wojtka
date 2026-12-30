import { sql } from "drizzle-orm";
import { bigint, boolean, customType, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { Listing, Report } from "@/core/types";

const bytea = customType<{ data: Uint8Array }>({ dataType: () => "bytea" });
const now = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();

/* Tabele Better Auth (nazwy kolumn zgodne z adapterem Drizzle). */
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});
const owner = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: owner(),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("session_user_idx").on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: owner(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("account_user_idx").on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

/** Limity prób: logowanie (Better Auth) i własne limity API. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* Domena DealCheck. */
export const offers = pgTable("offers", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: owner(),
  url: text("url"),
  title: text("title").notNull(),
  favorite: boolean("favorite").notNull().default(false),
  watched: boolean("watched").notNull().default(false),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("offers_user_idx").on(t.userId, t.updatedAt)]);

export const analyses = pgTable("analyses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: owner(),
  offerId: uuid("offer_id").notNull().references(() => offers.id, { onDelete: "cascade" }),
  /** Skrót danych wejściowych: identyczna analiza nie jest liczona ani naliczana drugi raz. */
  inputHash: text("input_hash").notNull(),
  listing: jsonb("listing").$type<Listing>().notNull(),
  report: jsonb("report").$type<Report>().notNull(),
  pricePln: integer("price_pln"),
  dealScore: integer("deal_score"),
  charged: boolean("charged").notNull(),
  createdAt: now("created_at"),
}, (t) => [
  index("analyses_user_idx").on(t.userId, t.createdAt),
  index("analyses_offer_idx").on(t.offerId, t.createdAt),
  index("analyses_user_hash_idx").on(t.userId, t.inputHash),
]);

/** Historia ceny i oceny obserwowanej oferty. */
export const snapshots = pgTable("offer_snapshots", {
  id: uuid("id").primaryKey().defaultRandom(),
  offerId: uuid("offer_id").notNull().references(() => offers.id, { onDelete: "cascade" }),
  pricePln: integer("price_pln"),
  dealScore: integer("deal_score"),
  origin: text("origin", { enum: ["analysis", "manual", "fetched"] }).notNull(),
  createdAt: now("created_at"),
}, (t) => [index("snapshots_offer_idx").on(t.offerId, t.createdAt)]);

export const attachments = pgTable("attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: owner(),
  analysisId: uuid("analysis_id").notNull().references(() => analyses.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["screenshot", "photo"] }).notNull(),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  createdAt: now("created_at"),
}, (t) => [index("attachments_analysis_idx").on(t.analysisId)]);

/** Własna baza cen DealCheck. Bez danych sprzedawcy i bez treści ogłoszeń. */
export const priceObservations = pgTable("price_observations", {
  id: uuid("id").primaryKey().defaultRandom(),
  modelId: text("model_id").notNull(),
  storageGb: integer("storage_gb"),
  condition: text("condition"),
  pricePln: integer("price_pln").notNull(),
  url: text("url").notNull().unique(),
  contributorId: text("contributor_id").references(() => user.id, { onDelete: "set null" }),
  observedAt: now("observed_at"),
}, (t) => [index("prices_model_idx").on(t.modelId, t.observedAt)]);

/** Księga analiz: saldo to suma `delta`. Wpisów nie zmieniamy ani nie usuwamy. */
export const creditLedger = pgTable("credit_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: owner(),
  delta: integer("delta").notNull(),
  kind: text("kind", { enum: ["free", "analysis", "purchase", "admin"] }).notNull(),
  /** Klucz idempotencji, np. id analizy albo id płatności u operatora. */
  ref: text("ref").notNull(),
  note: text("note").notNull().default(""),
  createdAt: now("created_at"),
}, (t) => [uniqueIndex("ledger_kind_ref_idx").on(t.kind, t.ref), index("ledger_user_idx").on(t.userId, t.createdAt)]);

export const assistantMessages = pgTable("assistant_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: owner(),
  analysisId: uuid("analysis_id").notNull().references(() => analyses.id, { onDelete: "cascade" }),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  /** rules = odpowiedź z reguł, model = odpowiedź modelu językowego. */
  engine: text("engine", { enum: ["user", "rules", "model"] }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, precision: 6 }).notNull().default(sql`clock_timestamp()`),
}, (t) => [index("assistant_analysis_idx").on(t.analysisId, t.createdAt)]);

