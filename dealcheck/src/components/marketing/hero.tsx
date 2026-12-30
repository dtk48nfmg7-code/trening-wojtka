"use client";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { LensScale } from "@/components/ui/scale";
import { LinkForm } from "./link-form";

export function Hero() {
  const arrows = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    let raf = 0;
    const paint = () => {
      raf = 0;
      const p = Math.min(1, scrollY / (innerHeight * 0.32));
      if (!arrows.current) return;
      arrows.current.style.opacity = String(1 - p);
      arrows.current.style.visibility = p >= 1 ? "hidden" : "visible";
    };
    const on = () => (raf ||= requestAnimationFrame(paint));
    addEventListener("scroll", on, { passive: true });
    paint();
    return () => { removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section data-lens-host className="relative flex min-h-svh flex-col overflow-hidden bg-[radial-gradient(90%_70%_at_50%_-10%,#24272a_0%,#17191b_45%,#111213_100%)]">
      <div className="shell flex flex-1 flex-col items-center justify-center pt-28 pb-6 text-center">
        <h1 className="rise text-[clamp(2.55rem,6.6vw,5.3rem)] leading-[1.03] tracking-[-0.038em]">
          <span className="block">Kupuj świadomie.</span>
          <span className="block text-mute">Sprawdzaj, zanim zapłacisz.</span>
        </h1>
        <p className="rise mt-6 max-w-[54ch] text-[1.08rem] text-soft sm:text-[1.18rem]" style={{ animationDelay: "80ms" }}>
          Wklej link do ogłoszenia smartfona. DealCheck oceni cenę, stan i ryzyko, a potem podpowie, o co zapytać sprzedawcę.
        </p>
        <div className="rise mt-10 w-full max-w-[760px]" style={{ animationDelay: "160ms" }}>
          <LinkForm id="link" />
          <p className="mt-1 text-[0.98rem] text-soft">
            Pierwsza analiza jest darmowa, bez podawania karty.{" "}
            <Link href="/demo" className="link text-ink">Zobacz przykładowy raport</Link>
          </p>
        </div>
      </div>
      <div className="relative pb-5">
        <a ref={arrows} href="#jak-dziala" aria-label="Zobacz, jak działa DealCheck" className="mx-auto mb-3 flex w-fit flex-col items-center rounded-full px-5 py-2 text-soft hover:text-ink">
          <ChevronDown className="size-6 animate-[nudge_2.4s_ease-in-out_infinite]" aria-hidden />
          <ChevronDown className="-mt-3.5 size-6 animate-[nudge_2.4s_ease-in-out_0.16s_infinite] opacity-50" aria-hidden />
        </a>
        <LensScale />
      </div>
    </section>
  );
}
