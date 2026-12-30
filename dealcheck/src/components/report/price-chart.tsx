"use client";
import { useState } from "react";
import { formatDay } from "@/lib/dates";
import { formatPln } from "@/core/text";
import type { MarketStats } from "@/core/types";
import { cx } from "@/lib/cx";

/** Rozrzut cen podobnych ofert na jednej osi. Pionowe przesunięcie punktów tylko rozsuwa nakładające się wartości. */
export function PriceChart({ stats, price }: { stats: MarketStats; price: number | null }) {
  const [hit, setHit] = useState<number | null>(null);
  const lo = Math.min(stats.min, price ?? stats.min);
  const hi = Math.max(stats.max, price ?? stats.max);
  const pad = Math.max(1, (hi - lo) * 0.09);
  const at = (v: number) => ((v - lo + pad) / (hi - lo + pad * 2)) * 100;

  const rows: number[] = [];
  const dots = stats.observations.map((o, i) => {
    const x = at(o.price);
    let lane = 0;
    while (stats.observations.some((p, j) => j < i && rows[j] === lane && Math.abs(at(p.price) - x) < 3.4)) lane++;
    rows[i] = lane;
    return { o, x, y: (lane % 2 ? 1 : -1) * Math.ceil(lane / 2) * 17 };
  });
  const shown = hit === null ? null : dots[hit];

  return (
    <figure>
      <div className="relative h-52 select-none" onPointerLeave={() => setHit(null)}>
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-white/14" />
        <span aria-hidden className="absolute top-9 bottom-9 w-0.5 bg-white/45" style={{ left: `${at(stats.median)}%` }} />
        <Tag x={at(stats.median)} className="top-0 text-soft">Mediana {formatPln(stats.median)}</Tag>
        {dots.map(({ o, x, y }, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${formatPln(o.price)}, ${o.title}, ${o.source}`}
            onPointerEnter={() => setHit(i)}
            onFocus={() => setHit(i)}
            onBlur={() => setHit(null)}
            onClick={() => setHit(i)}
            className="absolute grid size-6 -translate-1/2 place-items-center rounded-full"
            style={{ left: `${x}%`, top: `calc(50% + ${y}px)` }}
          >
            <span className={cx("size-2.5 rounded-full shadow-[0_0_0_2px_var(--color-raised)] transition-transform duration-200", hit === i ? "scale-150 bg-ink" : "bg-[#8f959c]")} />
          </button>
        ))}
        {price !== null && (
          <>
            <span aria-hidden className="pointer-events-none absolute top-1/2 size-[1.15rem] -translate-1/2 rotate-45 rounded-[4px] bg-ink shadow-[0_0_0_3px_var(--color-raised)]" style={{ left: `${at(price)}%` }} />
            <Tag x={at(price)} className="bottom-0 font-[580] text-ink">Ta oferta {formatPln(price)}</Tag>
          </>
        )}
        {shown && (
          <div role="status" className="pointer-events-none absolute top-8 z-10 w-max max-w-56 -translate-x-1/2 rounded-m bg-[#2a2d30] px-3 py-2 text-[0.88rem] leading-snug shadow-[0_14px_30px_-12px_rgb(0_0_0/0.8)]" style={{ left: `clamp(7rem, ${shown.x}%, calc(100% - 7rem))` }}>
            <span className="block font-[580]">{formatPln(shown.o.price)}</span>
            <span className="block text-soft">{shown.o.title}</span>
            <span className="block text-soft">{formatDay(shown.o.observedAt)}</span>
          </div>
        )}
      </div>
      <figcaption className="mt-2 text-[0.92rem] text-mute">Każdy punkt to jedna porównywalna oferta. Romb to cena z tego ogłoszenia.</figcaption>
    </figure>
  );
}

const Tag = ({ x, className, children }: { x: number; className: string; children: React.ReactNode }) => (
  <span className={cx("absolute text-[0.92rem] whitespace-nowrap", className)} style={{ left: `clamp(0%, ${x}%, 100%)`, transform: `translateX(-${Math.max(0, Math.min(100, x))}%)` }}>{children}</span>
);
