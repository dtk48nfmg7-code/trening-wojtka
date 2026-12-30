"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/glass";

export function CopyQuestions({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("ok");
    } catch {
      setState("fail");
    }
    setTimeout(() => setState("idle"), 2400);
  };
  return (
    <Button variant="glass" className="mt-7" onClick={copy}>
      {state === "ok" ? <Check className="size-4 text-good" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">{state === "ok" ? "Skopiowano" : state === "fail" ? "Zaznacz i skopiuj ręcznie" : "Skopiuj pytania"}</span>
    </Button>
  );
}
