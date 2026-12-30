import type { Band, ScoreKey } from "@/core/types";
import { cx } from "@/lib/cx";

export const BAND_COLOR: Record<Band, string> = { green: "var(--color-good)", yellow: "var(--color-warn)", red: "var(--color-bad)", gray: "var(--color-none)" };
export const BAND_SHORT: Record<Band, string> = { green: "Korzystnie", yellow: "Ostrożnie", red: "Ostrzeżenie", gray: "Brak danych" };
export const SCORE_NAME: Record<ScoreKey, string> = {
  deal: "DealCheck Score",
  price: "Price Score",
  completeness: "Completeness Score",
  condition: "Condition Score",
  risk: "Risk Score",
  confidence: "Confidence Score",
};
export const SCORE_HINT: Record<ScoreKey, string> = {
  deal: "Ocena łączna",
  price: "Atrakcyjność ceny",
  completeness: "Kompletność ogłoszenia",
  condition: "Stan produktu",
  risk: "Poziom ryzyka, niżej = lepiej",
  confidence: "Jakość danych, nie oferty",
};

/** Każda kategoria ma inny kształt, więc znaczenie nie zależy od samego koloru. */
export function BandIcon({ band, className }: { band: Band; className?: string }) {
  const p = { fill: "none", stroke: BAND_COLOR[band], strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 20 20" className={cx("size-5 shrink-0", className)} aria-hidden {...p}>
      {band === "green" && <><circle cx="10" cy="10" r="7.6" /><path d="m6.8 10.3 2.2 2.2 4.3-4.8" /></>}
      {band === "yellow" && <><path d="M10 2.9 18 16.6H2Z" /><path d="M10 8v3.6M10 14v.1" /></>}
      {band === "red" && <><path d="M6.9 2.4h6.2l4.5 4.5v6.2l-4.5 4.5H6.9l-4.5-4.5V6.9Z" /><path d="M10 6.4v4.4M10 13.6v.1" /></>}
      {band === "gray" && <><circle cx="10" cy="10" r="7.6" strokeDasharray="2.6 3.2" /><path d="M7.4 10h5.2" /></>}
    </svg>
  );
}

export function BandTag({ band, children, className }: { band: Band; children?: React.ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 text-[0.9rem] font-[560] text-ink", className)}>
      <BandIcon band={band} className="size-[1.15em]" />
      {children ?? BAND_SHORT[band]}
    </span>
  );
}

/** Wynik na podziałce 0–100. Przy braku danych podziałka zostaje pusta. */
export function ScoreScale({ value, band, label, size = "s" }: { value: number | null; band: Band; label: string; size?: "s" | "l" }) {
  const big = size === "l";
  const n = big ? 50 : 25;
  return (
    <div role="img" aria-label={value === null ? `${label}: brak danych` : `${label}: ${value} na 100`} className={cx("relative flex items-end justify-between", big ? "h-11" : "h-4")}>
      {Array.from({ length: n + 1 }, (_, i) => {
        const at = (i * 100) / n;
        const on = value !== null && at <= value;
        const major = i % 5 === 0;
        return <span key={i} className="w-px origin-bottom animate-[tick-in_0.5s_var(--ease-glide)_both] sm:w-[1.5px]" style={{ animationDelay: `${i * (big ? 12 : 10)}ms`, height: major ? "62%" : "38%", background: on ? BAND_COLOR[band] : "rgb(255 255 255 / 0.17)", opacity: on ? 0.45 + 0.55 * (at / Math.max(1, value)) : 1 }} />;
      })}
      {value !== null && (
        <span aria-hidden className="absolute bottom-0 h-full rounded-full" style={{ left: `calc(${value}% - ${big ? 1.5 : 1}px)`, width: big ? 3 : 2, background: BAND_COLOR[band] }} />
      )}
    </div>
  );
}
