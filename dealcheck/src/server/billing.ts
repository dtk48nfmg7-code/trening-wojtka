import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { FREE_ANALYSES, PLANS } from "@/core/plans";
import { type Db, getDb, schema } from "./db";
import { AppError } from "./errors";

const L = schema.creditLedger;

/** Idempotentne: unikalny klucz (kind, ref) nie pozwala przyznać darmowej analizy dwa razy. */
export async function ensureFreeGrant(userId: string, db?: Db) {
  await (db ?? (await getDb()))
    .insert(L)
    .values({ userId, delta: FREE_ANALYSES, kind: "free", ref: userId, note: "Darmowa analiza na start" })
    .onConflictDoNothing();
}

export async function balance(userId: string, db?: Db): Promise<number> {
  const conn = db ?? (await getDb());
  await ensureFreeGrant(userId, conn);
  const [row] = await conn.select({ total: sql<number>`coalesce(sum(${L.delta}), 0)::int` }).from(L).where(eq(L.userId, userId));
  return row.total;
}

export async function ledger(userId: string) {
  return (await getDb()).select().from(L).where(eq(L.userId, userId)).orderBy(desc(L.createdAt)).limit(50);
}

/**
 * Jedyna droga przyznania płatnych analiz. Ma ją wołać zweryfikowany webhook operatora,
 * z identyfikatorem płatności jako `ref`: powtórzony webhook niczego nie doda.
 */
export async function grantCredits(userId: string, amount: number, ref: string, kind: "purchase" | "admin", note: string) {
  const rows = await (await getDb()).insert(L).values({ userId, delta: amount, kind, ref, note }).onConflictDoNothing().returning({ id: L.id });
  return rows.length > 0;
}

/** Kontrakt dla operatora płatności (Stripe, Przelewy24, PayU…). */
export interface PaymentProvider {
  createCheckout(input: { userId: string; planId: string; amountGr: number; recurring: boolean }): Promise<{ redirectUrl: string }>;
  /** Musi zweryfikować podpis i zwrócić null dla zdarzeń bez skutku księgowego. */
  parseWebhook(request: Request): Promise<{ paymentId: string; userId: string; planId: string } | null>;
}

/** W becie nie ma podłączonego operatora, więc funkcja zawsze zwraca null. */
export function getPaymentProvider(): PaymentProvider | null {
  return null;
}

export async function startCheckout(userId: string, planId: string) {
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) throw new AppError("unknown_plan", "Nie ma takiego pakietu.", 404);
  const provider = getPaymentProvider();
  if (!provider) throw new AppError("payments_not_configured", "Płatności nie są jeszcze włączone. Niczego nie pobraliśmy.", 503);
  return provider.createCheckout({ userId, planId, amountGr: plan.priceGr, recurring: plan.recurring });
}
