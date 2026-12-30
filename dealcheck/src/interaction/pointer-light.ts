"use client";
import { type RefObject, useEffect } from "react";

/**
 * Wspólny silnik reakcji na kursor. Jedna pętla requestAnimationFrame obsługuje wszystkie
 * aktywne elementy i zatrzymuje się, gdy każdy z nich wróci do spoczynku.
 */
export interface LightOptions {
  /** Maksymalny przechył w stopniach (0 = brak). */
  tilt?: number;
  /** Maksymalne przesunięcie za kursorem w px (0 = brak). */
  magnet?: number;
}

interface Body {
  el: HTMLElement;
  opts: Required<LightOptions>;
  rect: DOMRect | null;
  target: { x: number; y: number; g: number };
  now: { x: number; y: number; g: number };
}

const active = new Set<Body>();
let frame = 0;
const EASE = 0.14;

function tick() {
  for (const b of active) {
    let rest = true;
    for (const k of ["x", "y", "g"] as const) {
      const d = b.target[k] - b.now[k];
      if (Math.abs(d) > 0.002) rest = false;
      b.now[k] += d * EASE;
    }
    paint(b);
    if (rest && b.target.g === 0) {
      active.delete(b);
      clear(b.el);
    }
  }
  frame = active.size ? requestAnimationFrame(tick) : 0;
}

function paint({ el, now, opts }: Body) {
  const s = el.style;
  s.setProperty("--mx", `${(now.x * 100).toFixed(2)}%`);
  s.setProperty("--my", `${(now.y * 100).toFixed(2)}%`);
  s.setProperty("--glow", now.g.toFixed(3));
  const dx = (now.x - 0.5) * 2 * now.g;
  const dy = (now.y - 0.5) * 2 * now.g;
  if (opts.tilt) s.transform = `perspective(1100px) rotateX(${(-dy * opts.tilt).toFixed(3)}deg) rotateY(${(dx * opts.tilt).toFixed(3)}deg)`;
  if (opts.magnet) {
    s.setProperty("--tx", `${(dx * opts.magnet).toFixed(2)}px`);
    s.setProperty("--ty", `${(dy * opts.magnet).toFixed(2)}px`);
  }
}

function clear(el: HTMLElement) {
  for (const p of ["--mx", "--my", "--glow", "--tx", "--ty", "transform"]) el.style.removeProperty(p);
}

export function attachLight(el: HTMLElement, options: LightOptions = {}): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const body: Body = {
    el,
    opts: { tilt: options.tilt ?? 0, magnet: options.magnet ?? 0 },
    rect: null,
    target: { x: 0.5, y: 0, g: 0 },
    now: { x: 0.5, y: 0, g: 0 },
  };
  const wake = () => {
    active.add(body);
    frame ||= requestAnimationFrame(tick);
  };
  const move = (e: PointerEvent) => {
    // Dotyk: krótkie światło pod palcem, bez przechyłu i bez blokowania przewijania.
    if (e.pointerType === "touch" && e.type !== "pointerdown") return;
    const r = (body.rect ??= el.getBoundingClientRect());
    body.target = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, g: 1 };
    if (body.now.g < 0.02) Object.assign(body.now, { x: body.target.x, y: body.target.y });
    wake();
  };
  const enter = (e: PointerEvent) => {
    body.rect = null;
    move(e);
  };
  const leave = () => {
    body.rect = null;
    body.target.g = 0;
    wake();
  };
  const forget = () => (body.rect = null);
  el.addEventListener("pointerenter", enter);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerdown", enter);
  for (const t of ["pointerleave", "pointercancel"] as const) el.addEventListener(t, leave);
  addEventListener("scroll", forget, { passive: true });
  return () => {
    el.removeEventListener("pointerenter", enter);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerdown", enter);
    for (const t of ["pointerleave", "pointercancel"] as const) el.removeEventListener(t, leave);
    removeEventListener("scroll", forget);
    active.delete(body);
    clear(el);
  };
}

export function usePointerLight(ref: RefObject<HTMLElement | null>, { tilt = 0, magnet = 0 }: LightOptions = {}, enabled = true) {
  useEffect(() => (ref.current && enabled ? attachLight(ref.current, { tilt, magnet }) : undefined), [ref, tilt, magnet, enabled]);
}
