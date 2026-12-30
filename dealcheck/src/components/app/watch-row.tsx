"use client";
import { ExternalLink, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import { formatPln } from "@/core/text";
import type { Band } from "@/core/types";
import { BandIcon } from "@/components/ui/band";
import { Button, ButtonLink } from "@/components/ui/glass";
import { ApiError, call, messageOf } from "@/lib/client";
import { formatTime } from "@/lib/dates";
import { readNumber } from "@/components/analyze/facts";

export interface WatchView {
  id: string;
  title: string;
  url: string | null;
  analysisId: string | null;
  band: Band;
  snapshots: { price: number | null; score: number | null; origin: "analysis" | "manual" | "fetched"; at: string }[];
}
const ORIGIN = { analysis: "z analizy", manual: "wpisana ręcznie", fetched: "pobrana ze strony" };

export function WatchRow({ offer: o }: { offer: WatchView }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const priced = o.snapshots.filter((s): s is typeof s & { price: number } => s.price !== null);
  const last = priced.at(-1), first = priced[0], before = priced.at(-2);
  const scores = o.snapshots.filter((s) => s.score !== null && s.origin === "analysis");
  const score = scores.at(-1)?.score ?? null;
  const prevScore = scores.at(-2)?.score ?? null;
  const change = last && before ? last.price - before.price : 0;

  const refresh = async (price: number | null) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await call<{ price: number; previous: number | null }>(`/api/offers/${o.id}/refresh`, "POST", { price });
      setManual(false);
      setNote({ bad: false, text: r.previous === null || r.previous === r.price ? "Cena bez zmian." : `Zmiana z ${formatPln(r.previous)} na ${formatPln(r.price)}.` });
      router.refresh();
    } catch (e) {
      if (e instanceof ApiError && e.code === "manual_required") {
        setManual(true);
        setNote({ bad: false, text: e.message });
        setTimeout(() => input.current?.focus(), 50);
      } else setNote({ bad: true, text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const n = readNumber(input.current?.value ?? "");
    if (!n || n > 100_000) return setNote({ bad: true, text: "Wpisz cenę w złotych, na przykład 1490." });
    void refresh(Math.round(n));
  };
  const unwatch = async () => {
    try {
      await call(`/api/offers/${o.id}`, "PATCH", { watched: false });
      router.refresh();
    } catch (e) {
      setNote({ bad: true, text: messageOf(e) });
    }
  };

  return (
    <li className="border-b border-line py-7">
      <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0">
          <h2 className="flex items-center gap-3 text-[1.25rem]"><BandIcon band={o.band} />{o.analysisId ? <Link href={`/app/analizy/${o.analysisId}`} className="link truncate rounded-s">{o.title}</Link> : o.title}</h2>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 text-[1.8rem] font-[560] tracking-[-0.03em]">
            {last ? formatPln(last.price) : <span className="text-mute">Cena nieznana</span>}
            {change !== 0 && <span className={`text-[1rem] font-[520] tracking-normal ${change < 0 ? "text-good" : "text-[#e39a90]"}`}>{change < 0 ? "spadek o" : "wzrost o"} {formatPln(Math.abs(change))}</span>}
          </p>
          {last && <p className="text-[0.95rem] text-mute">{formatTime(last.at)}, {ORIGIN[last.origin]}{first && first.price !== last.price && ` · na początku ${formatPln(first.price)}`}</p>}
          <p className="mt-2 text-[0.98rem] text-soft">DealCheck Score: {score ?? "brak"}{score !== null && prevScore !== null && prevScore !== score && ` (poprzednio ${prevScore})`}</p>
        </div>
        <PriceLine points={priced} />
      </div>
      <div className="mt-5 -ml-1 flex flex-wrap items-center gap-2">
        <Button variant="glass" disabled={busy} onClick={() => void refresh(null)}><RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} aria-hidden />Odśwież cenę</Button>
        {!manual && <Button variant="quiet" onClick={() => { setManual(true); setTimeout(() => input.current?.focus(), 50); }}>Wpisz cenę</Button>}
        {o.analysisId && <ButtonLink variant="quiet" href={`/analiza?oferta=${o.analysisId}`}>Analizuj ponownie</ButtonLink>}
        {o.url && <a href={o.url} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-quiet">Ogłoszenie<ExternalLink className="size-4" aria-hidden /></a>}
        <Button variant="quiet" onClick={() => void unwatch()}>Przestań obserwować</Button>
      </div>
      {manual && (
        <form onSubmit={save} className="rise mt-4 flex max-w-sm gap-2">
          <input ref={input} aria-label={`Aktualna cena: ${o.title}`} inputMode="numeric" placeholder="Aktualna cena w zł" className="field" />
          <Button type="submit" disabled={busy}>Zapisz</Button>
        </form>
      )}
      <div aria-live="polite">{note && <p className={`rise mt-3 text-[0.96rem] ${note.bad ? "text-[#e6a79e]" : "text-soft"}`}>{note.text}</p>}</div>
    </li>
  );
}

/** Schodkowa linia ceny: między odczytami cena jest nieznana, więc nie rysujemy skosów. */
function PriceLine({ points }: { points: { price: number; at: string }[] }) {
  if (points.length < 2) return <p className="self-center text-[0.96rem] text-mute lg:text-right">Wykres pojawi się po drugim odczycie ceny.</p>;
  const W = 400, H = 92, pad = 12;
  const lo = Math.min(...points.map((p) => p.price)), hi = Math.max(...points.map((p) => p.price));
  const x = (i: number) => pad + (i / (points.length - 1)) * (W - pad * 2);
  const y = (v: number) => (hi === lo ? H / 2 : pad + ((hi - v) / (hi - lo)) * (H - pad * 2));
  const d = points.map((p, i) => (i ? `H${x(i)}V${y(p.price)}` : `M${x(0)} ${y(p.price)}`)).join("");
  return (
    <figure className="min-w-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label={`Historia ceny: ${points.map((p) => `${formatTime(p.at)}: ${formatPln(p.price)}`).join("; ")}`}>
        <path d={d} fill="none" stroke="#aeb3b9" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.price)} r={i === points.length - 1 ? 6 : 4.5} fill={i === points.length - 1 ? "#ecedee" : "#aeb3b9"} stroke="#111213" strokeWidth="2"><title>{`${formatPln(p.price)}, ${formatTime(p.at)}`}</title></circle>)}
      </svg>
      <figcaption className="mt-1 flex justify-between text-[0.9rem] text-mute"><span>{formatTime(points[0].at)}</span><span>{formatPln(lo)} – {formatPln(hi)}</span><span>{formatTime(points.at(-1)!.at)}</span></figcaption>
    </figure>
  );
}
