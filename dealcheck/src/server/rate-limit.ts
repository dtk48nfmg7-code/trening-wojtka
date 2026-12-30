import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { AppError } from "./errors";

/** Limit w stałym oknie czasowym, wspólny dla wszystkich instancji aplikacji. */
export async function consume(key: string, limit: number, windowMs: number): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  const t = schema.rateLimit;
  const [row] = await db
    .insert(t)
    .values({ id: randomUUID(), key: `app:${key}`, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: t.key,
      set: {
        count: sql`case when ${t.lastRequest} < ${now - windowMs} then 1 else ${t.count} + 1 end`,
        lastRequest: sql`case when ${t.lastRequest} < ${now - windowMs} then ${now} else ${t.lastRequest} end`,
      },
    })
    .returning({ count: t.count });
  if (row.count > limit) throw new AppError("rate_limited", "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.", 429);
}
