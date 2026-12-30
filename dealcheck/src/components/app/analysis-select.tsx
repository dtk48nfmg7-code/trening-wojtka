"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function AnalysisSelect({ options, value }: { options: { id: string; label: string }[]; value: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="grid gap-1.5 text-[0.95rem] text-soft">
      Rozmowa o ofercie
      <select className="field min-h-12" aria-busy={pending} value={value} onChange={(e) => start(() => router.replace(`/app/asystent?o=${e.target.value}`))}>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
    </label>
  );
}
