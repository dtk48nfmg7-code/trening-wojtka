"use client";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";

export interface GlideItem {
  href: string;
  label: string;
  icon?: ReactNode;
}

/** Nawigacja z jednym wskaźnikiem, który płynie do elementu wybranego, najechanego lub mającego fokus. */
export function GlideNav({ items, current, vertical = false, label, className, itemClass, compact = false }: {
  items: GlideItem[];
  current: string | null;
  vertical?: boolean;
  label: string;
  className?: string;
  itemClass?: string;
  compact?: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const shown = hover ?? current;

  const measure = useCallback(() => {
    const el = shown && root.current?.querySelector<HTMLElement>(`[data-href="${CSS.escape(shown)}"]`);
    setBox(el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null);
  }, [shown]);

  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (root.current) ro.observe(root.current);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <nav ref={root} aria-label={label} className={cx("relative flex", vertical && "flex-col", className)} onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}>
      <span
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 rounded-full bg-white/9 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] transition-[transform,width,height,opacity] duration-[420ms] ease-glide"
        style={{ transform: `translate(${box?.x ?? 0}px, ${box?.y ?? 0}px)`, width: box?.w ?? 0, height: box?.h ?? 0, opacity: box ? 1 : 0 }}
      />
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          data-href={i.href}
          aria-current={i.href === current ? "page" : undefined}
          onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i.href)}
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(i.href)}
          className={cx("relative flex items-center rounded-full transition-colors duration-200", i.href === shown ? "text-ink" : "text-soft", itemClass)}
        >
          {i.icon}
          <span className={compact ? "sr-only" : undefined}>{i.label}</span>
        </Link>
      ))}
    </nav>
  );
}
