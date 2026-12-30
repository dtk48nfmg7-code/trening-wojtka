"use client";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { Disclosure } from "@/components/ui/disclosure";
import { cx } from "@/lib/cx";

export interface Choice { id: string; title: string; note: string; demo: boolean }
const MAX = 4;

export function ComparePicker({ choices, selected }: { choices: Choice[]; selected: string[] }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [picked, setPicked] = useOptimistic(selected);
  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    start(() => {
      setPicked(next);
      router.replace(`/app/porownywarka${next.length ? `?o=${next.map(encodeURIComponent).join(",")}` : ""}`, { scroll: false });
    });
  };
  return (
    <Disclosure title="Wybierz oferty" open={selected.length < 2} className="border-y border-line" aside={<span className="text-[0.98rem] font-[450] tracking-normal text-mute">{picked.length} z {MAX}</span>}>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {choices.map((c) => {
          const on = picked.includes(c.id);
          return (
            <li key={c.id}>
              <button type="button" aria-pressed={on} disabled={!on && picked.length >= MAX} onClick={() => toggle(c.id)} className={cx("flex w-full items-center gap-3 rounded-m px-4 py-3 text-left transition-colors disabled:opacity-45", on ? "bg-white/11" : "bg-white/4 hover:bg-white/8")}>
                <span className={cx("grid size-6 shrink-0 place-items-center rounded-full transition-colors", on ? "bg-ink text-base" : "shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.3)]")}><Check className={cx("size-4 transition-transform duration-300 ease-glide", on ? "scale-100" : "scale-0")} strokeWidth={2.8} aria-hidden /></span>
                <span className="min-w-0"><span className="block truncate font-[540]">{c.title}</span><span className="block text-[0.92rem] text-mute">{c.note}{c.demo && " · dane przykładowe"}</span></span>
              </button>
            </li>
          );
        })}
      </ul>
    </Disclosure>
  );
}
