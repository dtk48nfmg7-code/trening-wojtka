import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "./auth";
import { env } from "./env";
import { AppError } from "./errors";

type User = NonNullable<Awaited<ReturnType<typeof getUser>>>;
interface Options<S extends z.ZodType, A extends "user" | "optional"> {
  body?: S;
  auth: A;
}
interface Ctx<S extends z.ZodType, A extends "user" | "optional"> {
  req: Request;
  body: z.output<S>;
  user: A extends "user" ? User : User | null;
  params: Record<string, string>;
  ip: string;
}

/** Wspólna oprawa endpointów: pochodzenie żądania, sesja, walidacja i jednolite błędy. */
export function api<S extends z.ZodType, A extends "user" | "optional">(opts: Options<S, A>, handler: (c: Ctx<S, A>) => Promise<Response | object | void>) {
  return async (req: Request, route: { params: Promise<Record<string, string>> }) => {
    try {
      if (req.method !== "GET") assertSameOrigin(req);
      const user = await getUser();
      if (opts.auth === "user" && !user) throw new AppError("unauthorized", "Zaloguj się, aby kontynuować.", 401);
      let body: unknown;
      if (opts.body) {
        body = opts.body.parse(await req.json().catch(() => { throw new AppError("bad_json", "Nieprawidłowe dane żądania.", 400); }));
      }
      const out = await handler({
        req,
        body: body as z.output<S>,
        user: user as Ctx<S, A>["user"],
        params: await route.params,
        ip: req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local",
      });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof AppError) return fail(e.code, e.message, e.status);
      if (e instanceof z.ZodError) {
        const issue = e.issues[0];
        return fail("invalid", `Sprawdź pole „${issue.path.join(".") || "formularz"}”: ${issue.message}`, 422);
      }
      console.error("[api]", e);
      return fail("internal", "Coś poszło nie tak po naszej stronie. Spróbuj ponownie.", 500);
    }
  };
}

const fail = (code: string, message: string, status: number) => NextResponse.json({ error: { code, message } }, { status });

function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin === new URL(env().BETTER_AUTH_URL).origin) return;
  throw new AppError("bad_origin", "Żądanie z niedozwolonego źródła.", 403);
}

export const uuidParam = (v: string | undefined) => {
  if (!z.uuid().safeParse(v).success) throw new AppError("not_found", "Nie znaleźliśmy tego elementu.", 404);
  return v as string;
};
