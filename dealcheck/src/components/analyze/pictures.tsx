"use client";
import { ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Picture, shrink } from "@/lib/images";
import { cx } from "@/lib/cx";

export const MAX_PICTURES = 6;

/** Wybór plików, przeciąganie i wklejanie ze schowka (Ctrl+V). */
export function Pictures({ kind, title, hint, items, room, onAdd, onRemove }: {
  kind: Picture["kind"];
  title: string;
  hint: string;
  items: Picture[];
  room: number;
  onAdd: (p: Picture[]) => void;
  onRemove: (id: string) => void;
}) {
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const add = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return setError(files.length ? "Wybierz pliki graficzne: JPG, PNG lub WebP." : null);
    setBusy(true);
    setError(images.length > room ? `Możesz dodać łącznie ${MAX_PICTURES} obrazów. Pominęliśmy nadmiarowe.` : null);
    const done = await Promise.allSettled(images.slice(0, room).map((f) => shrink(f, kind)));
    setBusy(false);
    const ok = done.flatMap((d) => (d.status === "fulfilled" ? [d.value] : []));
    if (ok.length < Math.min(images.length, room)) setError("Części plików nie udało się otworzyć. Zapisz je jako JPG lub PNG.");
    if (ok.length) onAdd(ok);
  };

  const latest = useRef(add);
  useEffect(() => { latest.current = add; });
  useEffect(() => {
    if (kind !== "screenshot") return;
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); void latest.current(files); }
    };
    addEventListener("paste", paste);
    return () => removeEventListener("paste", paste);
  }, [kind]);

  return (
    <div>
      <button
        type="button"
        disabled={busy || room <= 0}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); }}
        className={cx("flex w-full items-center gap-4 rounded-l border border-dashed px-5 py-5 text-left transition-colors disabled:opacity-50", over ? "border-ink/70 bg-white/8" : "border-white/16 hover:border-white/32 hover:bg-white/4")}
      >
        <ImagePlus className="size-6 shrink-0 text-soft" aria-hidden />
        <span><span className="block font-[560]">{busy ? "Przygotowuję obrazy…" : title}</span><span className="block text-[0.93rem] text-mute">{hint}</span></span>
      </button>
      <input ref={input} type="file" accept="image/*" multiple hidden data-kind={kind} onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
      {error && <p role="alert" className="mt-2 text-[0.93rem] text-[#e6a79e]">{error}</p>}
      {items.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-3">
          {items.map((p, i) => (
            <li key={p.id} className="rise relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- podgląd lokalnego pliku */}
              <img src={p.preview} alt={`${kind === "photo" ? "Zdjęcie" : "Zrzut"} ${i + 1}`} className="h-24 w-auto max-w-36 rounded-m object-cover" />
              <button type="button" onClick={() => onRemove(p.id)} aria-label={`Usuń obraz ${i + 1}`} className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full bg-[#33363a] text-ink shadow-[0_4px_12px_rgb(0_0_0/0.5)] hover:bg-[#44484d]"><X className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
