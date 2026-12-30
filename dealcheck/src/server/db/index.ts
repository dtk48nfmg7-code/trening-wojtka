import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { env } from "../env";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

/**
 * Jeden kod, dwa silniki: Postgres (np. Supabase), gdy ustawiono DATABASE_URL,
 * a lokalnie wbudowany Postgres (PGlite) zapisujący dane w katalogu .data.
 */
async function connect(): Promise<Db> {
  const { DATABASE_URL, PGLITE_DIR } = env();
  if (DATABASE_URL) {
    const [{ default: postgres }, { drizzle }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]);
    // prepare: false jest wymagane przez pooler Supabase w trybie transakcyjnym.
    return drizzle(postgres(DATABASE_URL, { prepare: false, max: 5 }), { schema }) as unknown as Db;
  }
  if (process.env.VERCEL) throw new Error("Brak DATABASE_URL: wbudowana baza nie przetrwa w środowisku bezserwerowym.");
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  const memory = PGLITE_DIR.startsWith("memory:");
  if (!memory) mkdirSync(PGLITE_DIR, { recursive: true });
  const db = drizzle(new PGlite(PGLITE_DIR), { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return db as unknown as Db;
}

const g = globalThis as { __dealcheckDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  g.__dealcheckDb ??= connect().catch((e) => {
    g.__dealcheckDb = undefined;
    throw e;
  });
  return g.__dealcheckDb;
}
export { schema };
