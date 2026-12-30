"use client";
import { useEffect, useRef } from "react";
import { cx } from "@/lib/cx";

/**
 * Podziałka DealCheck: motyw przewodni marki i zarazem wskaźnik wyniku 0–100.
 * W trybie ozdobnym kreski rosną pod kursorem jak pod lupą.
 */
export function LensScale({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0;
    let x = -1, tx = -1, g = 0, tg = 0;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const n = w < 640 ? 50 : 100;
      const pad = 8;
      const step = (w - pad * 2) / n;
      const spread = Math.max(70, w * 0.085);
      for (let i = 0; i <= n; i++) {
        const px = pad + i * step;
        const v = (i * 100) / n;
        const near = g * Math.exp(-((px - x) ** 2) / (2 * spread * spread));
        const major = v % 10 === 0;
        const len = (major ? 20 : 10) + near * 26;
        const edge = Math.min(1, Math.min(px, w - px) / (w * 0.2));
        ctx.globalAlpha = ((major ? 0.42 : 0.2) + near * 0.55) * edge;
        ctx.fillStyle = "#e8eaec";
        ctx.fillRect(Math.round(px * 2) / 2, h - len, 1, len);
      }
      ctx.globalAlpha = 1;
    };
    const loop = () => {
      x += (tx - x) * 0.13;
      g += (tg - g) * 0.09;
      draw();
      raf = Math.abs(tx - x) > 0.2 || Math.abs(tg - g) > 0.004 ? requestAnimationFrame(loop) : 0;
    };
    const size = () => {
      const dpr = Math.min(2, devicePixelRatio);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };
    const host = canvas.closest<HTMLElement>("[data-lens-host]") ?? canvas;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      tx = e.clientX - canvas.getBoundingClientRect().left;
      if (g < 0.02) x = tx;
      tg = 1;
      raf ||= requestAnimationFrame(loop);
    };
    const leave = () => {
      tg = 0;
      raf ||= requestAnimationFrame(loop);
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    if (!still) {
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerleave", leave);
    }
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={cx("block h-14 w-full", className)} />;
}
