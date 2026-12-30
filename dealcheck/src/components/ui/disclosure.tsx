"use client";
import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { cx } from "@/lib/cx";

/** Rozwijana sekcja. Treść zostaje w DOM, więc animacja działa w obie strony, a zamknięta jest niedostępna dla fokusu. */
export function Disclosure({ title, aside, open: initial = false, children, className, level = 2 }: {
  title: ReactNode;
  aside?: ReactNode;
  open?: boolean;
  children: ReactNode;
  className?: string;
  level?: 2 | 3;
}) {
  const [open, setOpen] = useState(initial);
  const id = useId();
  const H = level === 2 ? "h2" : "h3";
  return (
    <section className={className}>
      <H className="text-[1.2rem] tracking-[-0.018em]">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="group flex min-h-16 w-full items-center gap-4 py-4 text-left">
          <span className="flex-1 transition-transform duration-300 ease-glide group-hover:translate-x-1">{title}</span>
          {aside}
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/5 text-soft transition-colors group-hover:bg-white/10 group-hover:text-ink">
            <ChevronDown className={cx("size-5 transition-transform duration-[420ms] ease-glide", open && "rotate-180")} aria-hidden />
          </span>
        </button>
      </H>
      <div id={id} className="reveal" data-open={open}>
        <div><div className="pb-8">{children}</div></div>
      </div>
    </section>
  );
}
