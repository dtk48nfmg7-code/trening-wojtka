import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../db";
import { AppError, notFound } from "../errors";
import { toPln } from "../market/fx";
import { importListing } from "../sources";

const { analyses: A, offers: O, snapshots: S } = schema;

export async function updateOffer(userId: string, id: string, patch: { favorite?: boolean; watched?: boolean }) {
  const rows = await (await getDb()).update(O).set(patch).where(and(eq(O.id, id), eq(O.userId, userId))).returning({ favorite: O.favorite, watched: O.watched });
  if (!rows[0]) throw notFound();
  return rows[0];
}

export async function watchlist(userId: string) {
  const db = await getDb();
  const offers = await db.select().from(O).where(and(eq(O.userId, userId), eq(O.watched, true))).orderBy(desc(O.updatedAt));
  if (!offers.length) return [];
  const ids = offers.map((o) => o.id);
  const [snaps, latest] = await Promise.all([
    db.select().from(S).where(inArray(S.offerId, ids)).orderBy(asc(S.createdAt)),
    db.selectDistinctOn([A.offerId], { offerId: A.offerId, id: A.id, report: A.report }).from(A).where(inArray(A.offerId, ids)).orderBy(A.offerId, desc(A.createdAt)),
  ]);
  return offers.map((o) => ({
    ...o,
    snapshots: snaps.filter((s) => s.offerId === o.id).map((s) => ({ price: s.pricePln, score: s.dealScore, origin: s.origin, at: s.createdAt.toISOString() })),
    analysis: latest.find((l) => l.offerId === o.id) ?? null,
  }));
}
export type WatchItem = Awaited<ReturnType<typeof watchlist>>[number];

/** Odświeża cenę: automatycznie, jeśli źródło na to pozwala, a w przeciwnym razie wartością od użytkownika. */
export async function refreshPrice(userId: string, id: string, manual: number | null) {
  const db = await getDb();
  const [o] = await db.select().from(O).where(and(eq(O.id, id), eq(O.userId, userId))).limit(1);
  if (!o) throw notFound();
  let price = manual;
  let origin: "manual" | "fetched" = "manual";
  if (price === null) {
    if (!o.url) throw new AppError("manual_required", "Ta oferta nie ma linku. Wpisz aktualną cenę ręcznie.", 409);
    const r = await importListing(o.url);
    if (r.status === "manual") throw new AppError("manual_required", `${r.reason} Wpisz aktualną cenę ręcznie.`, 409);
    if (r.listing.price === null) throw new AppError("manual_required", "Strona nie podaje ceny. Wpisz ją ręcznie.", 409);
    const pln = await toPln(r.listing.price, r.listing.currency);
    if (!pln) throw new AppError("manual_required", "Nie udało się przeliczyć waluty. Wpisz cenę w złotych.", 409);
    price = Math.round(pln.value);
    origin = "fetched";
  }
  const [prev] = await db.select().from(S).where(eq(S.offerId, id)).orderBy(desc(S.createdAt)).limit(1);
  await db.insert(S).values({ offerId: id, pricePln: price, dealScore: prev?.dealScore ?? null, origin });
  await db.update(O).set({ updatedAt: new Date() }).where(eq(O.id, id));
  return { price, previous: prev?.pricePln ?? null };
}
