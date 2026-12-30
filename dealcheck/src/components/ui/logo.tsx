import { useId } from "react";
import { cx } from "@/lib/cx";

/** Znak: pełna litera D, z której wycięty jest ptaszek wychodzący poza krawędź. */
export function Mark({ className, draw = false }: { className?: string; draw?: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={cx("size-7", className)} aria-hidden>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32">
        <rect width="32" height="32" fill="#fff" />
        <path className={draw ? "mark-c" : undefined} pathLength={1} d="m9.6 15.4 5 5L31 4" fill="none" stroke="#000" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      </mask>
      <path mask={`url(#${id})`} fill="currentColor" d="M6.2 3.5h9.3a12.5 12.5 0 0 1 0 25H6.2A2.2 2.2 0 0 1 4 26.3V5.7a2.2 2.2 0 0 1 2.2-2.2Z" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 text-[1.12rem] font-[620] tracking-[-0.025em]", className)}>
      <Mark />
      DealCheck
    </span>
  );
}
