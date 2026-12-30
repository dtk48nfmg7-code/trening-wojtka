"use client";
import { useId } from "react";
import { cx } from "@/lib/cx";

/** Przełącznik z jednym przesuwanym wskaźnikiem. Pod spodem zwykłe pola radio: działa klawiatura i czytnik ekranu. */
export function Segmented<T extends string>({ label, hideLabel, value, options, onChange, note }: {
  label: string;
  hideLabel?: boolean;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  note?: string | null;
}) {
  const name = useId();
  const at = Math.max(0, options.findIndex(([v]) => v === value));
  return (
    <fieldset className="min-w-0">
      <legend className={cx("mb-1.5 text-[0.95rem] text-soft", hideLabel && "sr-only")}>
        {label}
        {note && <span className="ml-2 text-mute">{note}</span>}
      </legend>
      <div className="relative grid h-11 rounded-full bg-black/25 p-1 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.07)]" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        <span aria-hidden className="absolute inset-y-1 left-1 rounded-full bg-white/12 shadow-[inset_0_1px_0_rgb(255_255_255/0.14)] transition-transform duration-[380ms] ease-glide" style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${at * 100}%)` }} />
        {options.map(([v, text]) => (
          <label key={v} className={cx("relative grid cursor-pointer place-items-center rounded-full px-2 text-center text-[0.92rem] leading-tight transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ink", v === value ? "text-ink" : "text-soft hover:text-ink")}>
            <input type="radio" name={name} value={v} checked={v === value} onChange={() => onChange(v)} className="sr-only" />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
