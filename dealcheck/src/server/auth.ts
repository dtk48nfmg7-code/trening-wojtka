import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ensureFreeGrant } from "./billing";
import { getDb, schema } from "./db";
import { env } from "./env";

async function create() {
  const { BETTER_AUTH_SECRET, BETTER_AUTH_URL } = env();
  if (!BETTER_AUTH_SECRET || BETTER_AUTH_SECRET.length < 32)
    throw new Error("Ustaw BETTER_AUTH_SECRET (min. 32 znaki). Lokalnie wystarczy: npm run setup");
  return betterAuth({
    secret: BETTER_AUTH_SECRET,
    baseURL: BETTER_AUTH_URL,
    database: drizzleAdapter(await getDb(), { provider: "pg", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 10, maxPasswordLength: 128, autoSignIn: true },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    user: { deleteUser: { enabled: true } },
    rateLimit: { enabled: process.env.DEALCHECK_E2E !== "1", storage: "database", window: 60, max: 60 },
    databaseHooks: { user: { create: { after: async (u) => ensureFreeGrant(u.id) } } },
  });
}

const g = globalThis as { __dealcheckAuth?: ReturnType<typeof create> };
export function getAuth() {
  g.__dealcheckAuth ??= create().catch((e) => {
    g.__dealcheckAuth = undefined;
    throw e;
  });
  return g.__dealcheckAuth;
}

export const getUser = cache(async () => {
  const session = await (await getAuth()).api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/** Dla stron: brak sesji kończy się przekierowaniem do logowania. */
export async function requireUser(returnTo = "/app") {
  const user = await getUser();
  if (!user) redirect(`/logowanie?dalej=${encodeURIComponent(returnTo)}`);
  return user;
}
