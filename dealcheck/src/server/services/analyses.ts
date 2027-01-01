import "server-only";
import { createHash } from "node:crypto";
import { and, count, desc, eq, gte, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { fillFromText, looksLikeAccessory } from "@/core/parser";
import { REVISION_LIMIT, REVISION_WINDOW_H } from "@/core/plans";
import { analyze } from "@/core/report";
import { type Listing, listingSchema, type ListingDraft } from "@/core/types";
import { balance } from "../billing";
import { type Db, getDb, schema } from "../db";
import { AppError, notFound } from "../errors";
import { gatherMarket } from "../market";
import { toPln } from "../market/fx";

const { analyses: A, offers: O, snapshots: S, attachments: F, priceObservations: P, creditLedger: L } = schema;

export interface AttachmentInput {
  kind: "screenshot" | "photo";
  mime: "image/jpeg" | "image/png" | "image/webp";
  base64: string;
}

const sortKeys = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sortKeys) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sortKeys(x)])) : v;
const hashInput = (l: Listing, offerId: string | null) => {
  // Pochodzenie danych nie zmienia treści oferty, więc nie wchodzi do skrótu.
  return createHash("sha256").update(JSON.stringify(sortKeys({ data: { ...l, sources: undefined }, offerId }))).digest("hex");
};

export function assertAnalyzable(l: Listing) {
  const named = l.modelId !== null || l.modelText !== "" || l.title !== "";
  if (!named) throw new AppError("incomplete", "Podaj model telefonu albo tytuł ogłoszenia.", 422);
  // Model wskazany ręcznie rozstrzyga: użytkownik wie, że to telefon.
  if (l.sources.modelId !== "user" && looksLikeAccessory(l.title))
    throw new AppError("not_phone", "To wygląda na ogłoszenie akcesorium lub części, a DealCheck ocenia na razie tylko telefony. Jeśli to telefon, wybierz model w sekcji „Dane telefonu”.", 422);
  if (l.price === null && l.description.length < 40)
    throw new AppError("incomplete", "Podaj cenę albo wklej treść ogłoszenia (co najmniej 40 znaków).", 422);
}

/** Czy ponowna analiza tej oferty jest bezpłatną poprawką. */
async function isFreeRevision(db: Db, userId: string, offerId: string, listing: Listing): Promise<boolean> {
  const since = new Date(Date.now() - REVISION_WINDOW_H * 3600_000);
  const [paid] = await db.select().from(A).where(and(eq(A.userId, userId), eq(A.offerId, offerId), eq(A.charged, true), gte(A.createdAt, since))).orderBy(desc(A.createdAt)).limit(1);
  if (!paid) return false;
  if (paid.listing.modelId && listing.modelId !== paid.listing.modelId) return false;
  const [{ n }] = await db.select({ n: count() }).from(A).where(and(eq(A.offerId, offerId), eq(A.charged, false), isNotNull(A.dealScore), gte(A.createdAt, paid.createdAt)));
  return n < REVISION_LIMIT;
}

/**
 * Pełna analiza. Zapis raportu i pobranie analizy z salda dzieją się w jednej transakcji:
 * błąd na dowolnym etapie wycofuje wszystko, więc nieudana operacja nigdy nie jest naliczana.
 * Raport bez DealCheck Score też jest darmowy i nie zużywa limitu poprawek.
 */
export async function runAnalysis(userId: string, input: { listing: ListingDraft; offerId?: string | null; attachments?: AttachmentInput[] }) {
  const db = await getDb();
  const listing = fillFromText(listingSchema.parse(input.listing));
  assertAnalyzable(listing);
  const offerId = input.offerId ?? null;
  if (offerId) await ownOffer(db, userId, offerId);

  const inputHash = hashInput(listing, offerId);
  const duplicate = (conn: Db) =>
    conn.select({ id: A.id }).from(A).where(and(eq(A.userId, userId), eq(A.inputHash, inputHash), gte(A.createdAt, new Date(Date.now() - 24 * 3600_000)))).limit(1);
  const [before] = await duplicate(db);
  if (before) return { id: before.id, charged: false, reused: true };

  // Szybka odmowa przed kosztownymi zapytaniami do rynku. Rozstrzyga sprawdzenie w transakcji.
  if (!(offerId && (await isFreeRevision(db, userId, offerId, listing))) && (await balance(userId)) < 1) throw noCredits();

  const pln = listing.price === null ? null : await toPln(listing.price, listing.currency);
  const pricePln = pln ? Math.round(pln.value) : null;
  const market = await gatherMarket(listing, pricePln, userId);
  if (pln?.note) market.sources.push({ id: "nbp", label: "Przeliczenie waluty", status: "ok", note: pln.note });
  else if (listing.price !== null && !pln) market.sources.push({ id: "nbp", label: "Przeliczenie waluty", status: "error", note: `Nie udało się pobrać kursu ${listing.currency}, więc nie oceniamy ceny.` });
  const report = analyze(listing, { market, pricePln });

  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    // Blokada na użytkownika: dwa równoległe kliknięcia nie wydadzą tej samej analizy dwa razy.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const [twin] = await duplicate(tx);
    if (twin) return { id: twin.id, charged: false, reused: true };
    const free = offerId ? await isFreeRevision(tx, userId, offerId, listing) : false;
    if (!free && (await balance(userId, tx)) < 1) throw noCredits();
    const charged = !free && report.scores.deal.value !== null;

    let target = offerId;
    if (target) await tx.update(O).set({ title: report.headline, url: listing.url, updatedAt: new Date() }).where(eq(O.id, target));
    else [{ id: target }] = await tx.insert(O).values({ userId, url: listing.url, title: report.headline }).returning({ id: O.id });

    const [{ id }] = await tx
      .insert(A)
      .values({ userId, offerId: target, inputHash, listing, report, pricePln, dealScore: report.scores.deal.value, charged })
      .returning({ id: A.id });
    await tx.insert(S).values({ offerId: target, pricePln, dealScore: report.scores.deal.value, origin: "analysis" });
    if (charged) await tx.insert(L).values({ userId, delta: -1, kind: "analysis", ref: id, note: report.headline });
    if (input.attachments?.length)
      await tx.insert(F).values(input.attachments.map((a) => ({ userId, analysisId: id, kind: a.kind, mime: a.mime, data: Buffer.from(a.base64, "base64") })));

    // Do bazy cen trafiają tylko oferty z adresem i rozpoznanym modelem.
    if (listing.modelId) {
      const rows = [
        ...(listing.url && pricePln ? [{ url: listing.url, pricePln, condition: listing.condition }] : []),
        ...listing.comparables.flatMap((c) => (c.url ? [{ url: c.url, pricePln: Math.round(c.price), condition: listing.condition === "new" ? "new" : null }] : [])),
      ].filter((r, i, all) => all.findIndex((x) => x.url === r.url) === i);
      if (rows.length)
        await tx
          .insert(P)
          .values(rows.map((r) => ({ ...r, modelId: listing.modelId!, storageGb: listing.storageGb, contributorId: userId })))
          .onConflictDoUpdate({ target: P.url, set: { pricePln: sql`excluded.price_pln`, observedAt: new Date() }, setWhere: eq(P.contributorId, userId) });
    }
    return { id, charged, reused: false };
  });
}

const noCredits = () => new AppError("no_credits", "Nie masz już dostępnych analiz. Niczego nie naliczyliśmy.", 402);

async function ownOffer(db: Db, userId: string, offerId: string) {
  const [o] = await db.select().from(O).where(and(eq(O.id, offerId), eq(O.userId, userId))).limit(1);
  if (!o) throw notFound();
  return o;
}

const cols = { id: A.id, offerId: A.offerId, report: A.report, pricePln: A.pricePln, dealScore: A.dealScore, charged: A.charged, createdAt: A.createdAt, favorite: O.favorite, watched: O.watched, url: O.url };

export async function listAnalyses(userId: string, limit = 100) {
  return (await getDb()).select(cols).from(A).innerJoin(O, eq(O.id, A.offerId)).where(eq(A.userId, userId)).orderBy(desc(A.createdAt)).limit(limit);
}
export type AnalysisRow = Awaited<ReturnType<typeof listAnalyses>>[number];

export async function getAnalysis(userId: string, id: string) {
  const db = await getDb();
  const [row] = await db.select(cols).from(A).innerJoin(O, eq(O.id, A.offerId)).where(and(eq(A.id, id), eq(A.userId, userId))).limit(1);
  if (!row) return null;
  const files = await db.select({ id: F.id, kind: F.kind }).from(F).where(eq(F.analysisId, id));
  return { ...row, files };
}

export async function getAnalysesByIds(userId: string, ids: string[]) {
  if (!ids.length) return [];
  const rows = await (await getDb()).select(cols).from(A).innerJoin(O, eq(O.id, A.offerId)).where(and(eq(A.userId, userId), inArray(A.id, ids)));
  return ids.flatMap((id) => rows.find((r) => r.id === id) ?? []);
}

export async function previousAnalyses(userId: string, exceptOfferId: string, limit = 4) {
  return (await getDb()).select(cols).from(A).innerJoin(O, eq(O.id, A.offerId)).where(and(eq(A.userId, userId), ne(A.offerId, exceptOfferId))).orderBy(desc(A.createdAt)).limit(limit);
}

/** Usuwa analizę, a gdy była ostatnią dla oferty, także samą ofertę. Wpis w księdze zostaje. */
export async function deleteAnalysis(userId: string, id: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [row] = await tx.delete(A).where(and(eq(A.id, id), eq(A.userId, userId))).returning({ offerId: A.offerId });
    if (!row) throw notFound();
    const [{ n }] = await tx.select({ n: count() }).from(A).where(eq(A.offerId, row.offerId));
    if (n === 0) await tx.delete(O).where(eq(O.id, row.offerId));
  });
}

export async function getAttachment(userId: string, id: string) {
  const [f] = await (await getDb()).select().from(F).where(and(eq(F.id, id), eq(F.userId, userId))).limit(1);
  return f ?? null;
}
