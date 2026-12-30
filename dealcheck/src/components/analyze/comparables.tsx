"use client";
import { Plus, X } from "lucide-react";
import { useId } from "react";
import { MIN_SAMPLE } from "@/core/market";
import { Button } from "@/components/ui/glass";
import { pickUrl } from "@/lib/pick-url";
import { readNumber } from "./facts";

export interface Row { id: string; price: string; title: string; url: string }
export const emptyRow = (): Row => ({ id: crypto.randomUUID(), price: "", title: "", url: "" });

/** Zwraca gotowe wiersze albo komunikat błędu. Puste wiersze pomijamy. */
export function readRows(rows: Row[]): { ok: { price: number; title: string; url: string | null }[]; error: string | null } {
  const ok = [];
  for (const r of rows) {
    if (!r.price.trim() && !r.title.trim() && !r.url.trim()) continue;
    const price = readNumber(r.price);
    if (!price || price > 100_000) return { ok: [], error: "Podaj cenę przy każdej podobnej ofercie albo usuń pusty wiersz." };
    const url = r.url.trim() ? pickUrl(r.url) : null;
    if (r.url.trim() && !url) return { ok: [], error: "Jeden z linków do podobnych ofert jest niepoprawny." };
    ok.push({ price, title: r.title.trim(), url });
  }
  return { ok, error: null };
}

export function Comparables({ rows, onChange }: { rows: Row[]; onChange: (r: Row[]) => void }) {
  const id = useId();
  const set = (at: string, p: Partial<Row>) => onChange(rows.map((r) => (r.id === at ? { ...r, ...p } : r)));
  return (
    <div>
      <p id={id} className="max-w-[62ch] text-[0.98rem] text-soft">
        Znajdź {MIN_SAMPLE} lub więcej ogłoszeń tego samego modelu z tą samą pamięcią i przepisz ich ceny w złotych. Dzięki temu ocenimy cenę na prawdziwych danych.
      </p>
      <ul className="mt-4 grid gap-3" aria-describedby={id}>
        {rows.map((r, i) => (
          <li key={r.id} className="rise grid grid-cols-[1fr_2.75rem] items-end gap-2 sm:grid-cols-[8rem_1fr_1.3fr_2.75rem]">
            <input aria-label={`Oferta ${i + 1}: cena w zł`} placeholder="Cena w zł" inputMode="numeric" className="field" value={r.price} onChange={(e) => set(r.id, { price: e.target.value })} />
            <input aria-label={`Oferta ${i + 1}: opis`} placeholder="Opis, np. stan dobry" maxLength={160} className="field max-sm:order-3 max-sm:col-span-2" value={r.title} onChange={(e) => set(r.id, { title: e.target.value })} />
            <input aria-label={`Oferta ${i + 1}: link`} placeholder="Link (niewymagany)" inputMode="url" className="field max-sm:order-4 max-sm:col-span-2" value={r.url} onChange={(e) => set(r.id, { url: e.target.value })} />
            <button type="button" aria-label={`Usuń ofertę ${i + 1}`} onClick={() => onChange(rows.filter((x) => x.id !== r.id))} className="grid size-11 place-items-center rounded-full text-mute hover:bg-white/8 hover:text-ink max-sm:order-2"><X className="size-5" aria-hidden /></button>
          </li>
        ))}
      </ul>
      <Button variant="quiet" className="mt-3 -ml-2" disabled={rows.length >= 12} onClick={() => onChange([...rows, emptyRow()])}><Plus className="size-4" aria-hidden />Dodaj ofertę</Button>
    </div>
  );
}
