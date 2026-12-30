"use client";
import { Search } from "lucide-react";
import { Fragment, type ReactNode, useDeferredValue, useState } from "react";
import { normalize } from "@/core/text";
import { Segmented } from "@/components/ui/segmented";

/** Filtruje wiersze wyrenderowane na serwerze: do przeglądarki nie trafiają pełne raporty. */
export function History({ rows }: { rows: { id: string; text: string; favorite: boolean; node: ReactNode }[] }) {
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"all" | "fav">("all");
  const needle = normalize(useDeferredValue(q)).trim();
  const shown = rows.filter((r) => (only === "all" || r.favorite) && normalize(r.text).includes(needle));
  return (
    <>
      <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_16rem]">
        <label className="relative">
          <span className="sr-only">Szukaj w analizach</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[1.1rem] -translate-y-1/2 text-mute" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj po modelu" className="field pl-11!" />
        </label>
        <Segmented hideLabel label="Filtr" value={only} onChange={setOnly} options={[["all", "Wszystkie"], ["fav", "Ulubione"]] as const} />
      </div>
      {shown.length ? <ul>{shown.map((r) => <Fragment key={r.id}>{r.node}</Fragment>)}</ul> : <p className="py-10 text-soft">{only === "fav" && !needle ? "Nie masz jeszcze ulubionych. Oznacz analizę gwiazdką." : "Nic nie pasuje do tego wyszukiwania."}</p>}
    </>
  );
}
