import { z } from "zod";
import { api } from "@/server/api";
import { consume } from "@/server/rate-limit";
import { ask } from "@/server/services/assistant";

const body = z.object({ analysisId: z.uuid(), question: z.string().trim().min(2).max(1000) });

export const POST = api({ auth: "user", body }, async ({ req, body, user }) => {
  await consume(`assistant:${user.id}`, 60, 24 * 3600_000);
  const { engine, stream } = await ask(user.id, body.analysisId, body.question, req.signal);
  const enc = new TextEncoder();
  const out = new ReadableStream<Uint8Array>({
    async pull(c) {
      const { value, done } = await stream.next();
      if (done) c.close();
      else c.enqueue(enc.encode(value));
    },
    async cancel() {
      await stream.return(undefined);
    },
  });
  return new Response(out, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-dealcheck-engine": engine } });
});
