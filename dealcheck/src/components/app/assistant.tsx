"use client";
import { ArrowUp } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { SUGGESTED_QUESTIONS } from "@/core/assistant-rules";
import { Button } from "@/components/ui/glass";
import { cx } from "@/lib/cx";

export interface Message { id: string; role: "user" | "assistant"; engine: "user" | "rules" | "model"; content: string }

export function Assistant({ analysisId, initial, aiReady, className }: { analysisId: string; initial: Message[]; aiReady: boolean; className?: string }) {
  const [items, setItems] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [items]);

  const send = async (question: string) => {
    const q = question.trim();
    if (q.length < 2 || busy) return;
    const mine = crypto.randomUUID(), theirs = crypto.randomUUID();
    setBusy(true);
    setError(null);
    setText("");
    setItems((x) => [...x, { id: mine, role: "user", engine: "user", content: q }]);
    abort.current = new AbortController();
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ analysisId, question: q }), signal: abort.current.signal });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error?.message ?? "Asystent nie odpowiedział. Spróbuj ponownie.");
      const engine = res.headers.get("x-dealcheck-engine") === "model" ? "model" : "rules";
      setItems((x) => [...x, { id: theirs, role: "assistant", engine, content: "" }]);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        setItems((x) => x.map((m) => (m.id === theirs ? { ...m, content: m.content + value } : m)));
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setItems((x) => x.filter((m) => m.id !== mine && m.id !== theirs));
      setText(q);
      setError(e instanceof TypeError ? "Połączenie zostało przerwane. Spróbuj ponownie." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cx("flex flex-col", className)}>
      <div ref={list} aria-live="polite" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
        {items.length === 0 && (
          <div>
            <p className="max-w-[46ch] text-soft">Znam ten raport, oceny i Twoje poprzednie analizy. Gdy czegoś nie wiem, powiem to wprost.</p>
            <ul className="mt-4 grid justify-items-start gap-2">{SUGGESTED_QUESTIONS.map((q) => <li key={q}><button type="button" onClick={() => void send(q)} className="rounded-[18px] bg-white/6 px-4 py-2.5 text-left text-[0.98rem] transition-colors hover:bg-white/11">{q}</button></li>)}</ul>
          </div>
        )}
        <ol className="grid gap-4">
          {items.map((m) => (
            <li key={m.id} className={cx("rise", m.role === "user" ? "ml-10 justify-self-end rounded-[18px] rounded-br-[6px] bg-white/10 px-4 py-2.5" : "mr-4")}>
              <span className="sr-only">{m.role === "user" ? "Ty: " : "DealCheck AI: "}</span>
              <p className="whitespace-pre-line">{m.content || <span className="animate-[pulse-soft_1.4s_infinite] text-mute">Piszę…</span>}</p>
              {m.role === "assistant" && m.content && <p className="mt-1 text-[0.88rem] text-mute">{m.engine === "model" ? "Odpowiedź modelu AI na podstawie raportu" : "Odpowiedź z reguł, na podstawie raportu"}</p>}
            </li>
          ))}
        </ol>
      </div>
      {error && <p role="alert" className="mt-3 text-[0.95rem] text-[#e6a79e]">{error}</p>}
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void send(text); }} className="mt-4 flex items-end gap-2">
        <label className="flex-1">
          <span className="sr-only">Pytanie do asystenta</span>
          <textarea rows={1} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }} placeholder="Zapytaj o tę ofertę" className="field block field-sizing-content max-h-40 min-h-12 resize-none rounded-[24px]! px-5!" />
        </label>
        <Button type="submit" aria-label="Wyślij" disabled={busy || text.trim().length < 2} className="size-12 shrink-0 px-0"><ArrowUp className="size-5" aria-hidden /></Button>
      </form>
      {!aiReady && <p className="mt-3 text-[0.9rem] text-mute">Model językowy nie jest jeszcze włączony. Odpowiadają reguły: o cenie, negocjacjach, ryzyku, pytaniach, baterii i porównaniu z poprzednią ofertą.</p>}
    </div>
  );
}
