"use client";
import Link from "next/link";
import { type ComponentProps, useRef } from "react";
import { usePointerLight } from "@/interaction/pointer-light";
import { cx } from "@/lib/cx";

/** Szklana powierzchnia z odbiciem podążającym za kursorem. `tilt` tylko dla pojedynczych, ważnych kart. */
export function Glass({ tilt = 0, className, ...p }: ComponentProps<"div"> & { tilt?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  usePointerLight(ref, { tilt });
  return <div ref={ref} className={cx("glass rounded-l", className)} {...p} />;
}

type Variant = "primary" | "glass" | "quiet" | "danger";
const CLASS: Record<Variant, string> = { primary: "btn btn-primary", glass: "btn glass", quiet: "btn btn-quiet", danger: "btn btn-danger" };

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Variant }) {
  const ref = useRef<HTMLButtonElement>(null);
  const lit = variant === "primary" || variant === "glass";
  usePointerLight(ref, { magnet: 2.5 }, lit);
  return <button ref={ref} type="button" className={cx(CLASS[variant], className)} {...p} />;
}

export function ButtonLink({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const lit = variant === "primary" || variant === "glass";
  usePointerLight(ref, { magnet: 2.5 }, lit);
  return <Link ref={ref} className={cx(CLASS[variant], className)} {...p} />;
}
