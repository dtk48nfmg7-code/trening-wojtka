"use client";
import { ArrowRight, Link2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useRef, useState, useTransition } from "react";
import { usePointerLight } from "@/interaction/pointer-light";
import { Button } from "@/components/ui/glass";
import { cx } from "@/lib/cx";
import { pickUrl } from "@/lib/pick-url";

export function LinkForm({ id, autoFocus = false }: { id?: string; autoFocus?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const box = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const errId = useId();
  usePointerLight(box);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const url = pickUrl(value);
    if (!url) {
      setError(value.trim() ? "To nie wygląda na link. Skopiuj pełny adres ogłoszenia z przeglądarki." : "Wklej link do ogłoszenia, które chcesz sprawdzić.");
      input.current?.focus();
      return;
    }
    start(() => router.push(`/analiza?url=${encodeURIComponent(url)}`));
  };

  return (
    <div className="w-full">
      <form ref={box} onSubmit={submit} noValidate className="glass flex flex-col gap-2 rounded-[30px] p-2 sm:flex-row sm:items-center sm:rounded-full sm:p-2.5">
        <label className="flex min-h-14 flex-1 cursor-text items-center gap-3 rounded-full px-4 sm:px-5">
          <Link2 className="size-5 shrink-0 text-mute" aria-hidden />
          <span className="sr-only">Link do ogłoszenia</span>
          <input
            ref={input}
            id={id}
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => { setValue(e.target.value); setError(null); }}
            aria-invalid={!!error}
            aria-describedby={error ? errId : undefined}
            placeholder="Wklej link do ogłoszenia"
            className="w-full min-w-0 bg-transparent text-[1.08rem] text-ink outline-none placeholder:text-mute"
          />
        </label>
        <Button type="submit" disabled={pending} className="min-h-14 px-7 text-[1.02rem]">
          {pending ? "Otwieram…" : "Analizuj ofertę"}
          <ArrowRight className="size-[1.15em]" aria-hidden />
        </Button>
      </form>
      <p id={errId} role="alert" className={cx("px-6 pt-2.5 text-left text-[0.95rem] text-[#e6a79e] transition-opacity", error ? "opacity-100" : "opacity-0")}>
        {error ?? "\u00a0"}
      </p>
    </div>
  );
}
