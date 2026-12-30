import { z } from "zod";
import { api, uuidParam } from "@/server/api";
import { notFound } from "@/server/errors";
import { getAttachment } from "@/server/services/analyses";

export const GET = api<z.ZodType, "user">({ auth: "user" }, async ({ user, params }) => {
  const f = await getAttachment(user.id, uuidParam(params.id));
  if (!f) throw notFound();
  return new Response(new Uint8Array(f.data), {
    headers: { "content-type": f.mime, "cache-control": "private, max-age=86400", "content-security-policy": "default-src 'none'", "x-content-type-options": "nosniff" },
  });
});
