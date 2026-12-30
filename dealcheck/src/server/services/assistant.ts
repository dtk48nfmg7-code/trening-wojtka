import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { answerFromRules } from "@/core/assistant-rules";
import { assistantPrompt } from "../ai/prompt";
import { getLlm } from "../ai/provider";
import { getDb, schema } from "../db";
import { notFound } from "../errors";
import { getAnalysis, previousAnalyses } from "./analyses";

const M = schema.assistantMessages;

export async function conversation(userId: string, analysisId: string) {
  return (await getDb())
    .select({ id: M.id, role: M.role, engine: M.engine, content: M.content })
    .from(M)
    .where(and(eq(M.userId, userId), eq(M.analysisId, analysisId)))
    .orderBy(asc(M.createdAt))
    .limit(200);
}

const NO_MODEL =
  "Na to pytanie nie umiem odpowiedzieć bez modelu językowego, a nie jest on jeszcze skonfigurowany. Mogę za to odpowiedzieć o cenie i negocjacjach, ryzyku, pytaniach do sprzedawcy, baterii, wyniku oraz porównaniu z poprzednią ofertą.";

export async function ask(userId: string, analysisId: string, question: string, signal?: AbortSignal) {
  const current = await getAnalysis(userId, analysisId);
  if (!current) throw notFound();
  const previous = await previousAnalyses(userId, current.offerId);
  const ctx = { report: current.report, pricePln: current.pricePln, previous };
  const db = await getDb();
  const llm = getLlm();
  const save = (role: "user" | "assistant", engine: "user" | "rules" | "model", content: string) => db.insert(M).values({ userId, analysisId, role, engine, content });

  if (!llm) {
    const content = answerFromRules(question, ctx) ?? NO_MODEL;
    await save("user", "user", question);
    await save("assistant", "rules", content);
    return { engine: "rules" as const, stream: (async function* () { yield content; })() };
  }

  const history = (await conversation(userId, analysisId)).slice(-20).map((m) => ({ role: m.role, content: m.content }));
  const chunks = llm.chat(assistantPrompt(ctx), [...history, { role: "user", content: question }], signal);
  // Pierwszy fragment czekamy tutaj, żeby błąd konfiguracji wrócił jako zwykła odpowiedź z kodem HTTP.
  const first = await chunks.next();
  await save("user", "user", question);
  return {
    engine: "model" as const,
    stream: (async function* () {
      let full = "";
      try {
        if (!first.done) { full += first.value; yield first.value; }
        for await (const c of chunks) { full += c; yield c; }
      } finally {
        if (full.trim()) await save("assistant", "model", full);
      }
    })(),
  };
}
