import "server-only";
import { z } from "zod";

const opt = z.string().trim().min(1).optional().or(z.literal("").transform(() => undefined));

const schema = z.object({
  DATABASE_URL: opt,
  PGLITE_DIR: z.string().default(".data/pglite"),
  BETTER_AUTH_SECRET: opt,
  BETTER_AUTH_URL: z.string().default("http://localhost:3000"),
  ANTHROPIC_API_KEY: opt,
  ANTHROPIC_MODEL: opt,
  EBAY_CLIENT_ID: opt,
  EBAY_CLIENT_SECRET: opt,
  ALLEGRO_CLIENT_ID: opt,
  ALLEGRO_CLIENT_SECRET: opt,
  DEALCHECK_EGRESS_PROXY: opt,
  DEALCHECK_ALLOWED_PORTALS: opt,
  PAYMENTS_PROVIDER: opt,
});

let cached: z.infer<typeof schema> | null = null;
export const env = () => (cached ??= schema.parse(process.env));

/** Które integracje mają komplet konfiguracji. Nie zwraca żadnych sekretów. */
export function integrations() {
  const e = env();
  return {
    ai: Boolean(e.ANTHROPIC_API_KEY && e.ANTHROPIC_MODEL),
    ebay: Boolean(e.EBAY_CLIENT_ID && e.EBAY_CLIENT_SECRET),
    allegro: Boolean(e.ALLEGRO_CLIENT_ID && e.ALLEGRO_CLIENT_SECRET),
    payments: false, // patrz src/server/billing.ts
    postgres: Boolean(e.DATABASE_URL),
  };
}
