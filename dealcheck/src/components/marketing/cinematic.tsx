"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Check, Minus, Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import { BandIcon, BandTag, ScoreScale } from "@/components/ui/band";
import { ButtonLink } from "@/components/ui/glass";
import { Mark } from "@/components/ui/logo";
import { attachLight } from "@/interaction/pointer-light";
import { useMedia } from "@/interaction/use-media";
import { formatPln } from "@/core/text";
import type { Report } from "@/core/types";
import { cx } from "@/lib/cx";
import { homography, type Quad, toMatrix3d } from "./homography";
import type { createPhone, PhonePose } from "./phone-scene";

/** Ekran monitora na zdjęciu biura (2048 × 1152), zmierzony w pikselach. */
const PHOTO = { w: 2048, h: 1152 };
const SCREEN: Quad = [[822.8, 271.9], [1622.2, 199], [1612.2, 729], [806.2, 708.5]];
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

const STEPS = ["Odczytana treść ogłoszenia", "Rozpoznany model: iPhone 13, 128 GB", "Porównanie z podobnymi ofertami", "Sprawdzona kompletność opisu", "Wyszukane sygnały ryzyka", "Raport gotowy"];
const AUDIENCE = [
  ["Kupujesz używany telefon", "Dostajesz listę rzeczy do sprawdzenia i gotowe pytania, zanim umówisz się na odbiór."],
  ["Porównujesz kilka ofert", "Zestawiasz od dwóch do czterech ogłoszeń obok siebie i widzisz, skąd biorą się różnice."],
  ["Nie znasz się na parametrach", "Raport tłumaczy, co oznaczają pamięć, kondycja baterii i wymieniane części."],
  ["Chcesz ograniczyć ryzyko", "Widzisz sygnały ostrzegawcze razem z cytatem z ogłoszenia, na którym się opierają."],
];

export function Cinematic({ demo, pricePln }: { demo: Report; pricePln: number }) {
  const root = useRef<HTMLElement>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)", true);
  const mobile = useMedia("(max-width: 820px)");
  const mode = reduced ? "static" : "scroll";

  useEffect(() => {
    const el = root.current;
    if (!el || reduced) return;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const $ = <T extends Element = HTMLElement>(s: string) => el.querySelector<T>(s)!;
    const canvas = $<HTMLCanvasElement>("[data-phone]");
    const still = $("[data-phone-still]");
    const stage = $("[data-stage]");
    const photo = $("[data-photo]");
    const monitor = $("[data-monitor]");
    const ui = mobile ? { w: 640, h: 400 } : { w: 1280, h: 720 };

    let phone: ReturnType<typeof createPhone> | null = null;
    let dead = false;
    let size = { w: stage.clientWidth, h: stage.clientHeight };
    const pose: PhonePose = mobile
      ? { x: 0, y: -4, z: -1, rx: 0.3, ry: -2.7, rz: 0.12, scan: 0 }
      : { x: 1.1, y: -3.4, z: -1, rx: 0.3, ry: -2.75, rz: 0.14, scan: 0 };
    const cam = { p: 0, on: 0 };

    /** Jedna macierz przesuwa zdjęcie i interfejs tak, że kamera „podjeżdża” na wprost monitora. */
    const paintOffice = () => {
      if (!cam.on) return;
      const { w, h } = size;
      const s = Math.max(w / PHOTO.w, h / PHOTO.h) * 1.02;
      const mid = 1215 * s;
      const ox = Math.min(0, Math.max(w - PHOTO.w * s, w < h ? w * 0.5 - mid : (w - PHOTO.w * s) / 2));
      const oy = (h - PHOTO.h * s) / 2;
      const from = SCREEN.map(([x, y]) => [x * s + ox, y * s + oy]) as Quad;
      const fw = Math.min(w * (mobile ? 0.94 : 0.8), h * 0.8 * (ui.w / ui.h));
      const fh = (fw * ui.h) / ui.w;
      const x0 = (w - fw) / 2, y0 = (h - fh) / 2 + (mobile ? 0 : h * 0.02);
      const to: Quad = [[x0, y0], [x0 + fw, y0], [x0 + fw, y0 + fh], [x0, y0 + fh]];
      const cur = from.map(([x, y], i) => [x + (to[i][0] - x) * cam.p, y + (to[i][1] - y) * cam.p]) as Quad;
      photo.style.transform = toMatrix3d(homography(SCREEN, cur));
      monitor.style.transform = toMatrix3d(homography([[0, 0], [ui.w, 0], [ui.w, ui.h], [0, ui.h]], cur));
    };
    /** Bez WebGL ten sam ruch wykonuje gotowy obraz: pozycja sceny 3D przeliczona na piksele (kamera w odległości 8,4). */
    const paintPhone = () => {
      if (phone) return phone.pose(pose);
      if (!el.dataset.nogl) return;
      const near = 8.4 / (8.4 - pose.z);
      const unit = (size.h / (2 * 8.4 * Math.tan(((size.w / size.h < 0.8 ? 34 : 26) * Math.PI) / 360))) * near;
      const tall = 3.03 * unit;
      still.style.height = `${tall}px`;
      still.style.transform = `translate(-50%, -50%) translate(${pose.x * unit}px, ${-pose.y * unit}px)`;
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: el, start: "top 55%", end: "bottom bottom", scrub: 0.45, invalidateOnRefresh: true },
        onUpdate: () => { paintOffice(); paintPhone(); },
      });
      const show = (s: gsap.TweenTarget, at: number, d = 2, y = 34) => tl.fromTo(s, { autoAlpha: 0, y }, { autoAlpha: 1, y: 0, duration: d, ease: "power2.out" }, at);
      const hide = (s: gsap.TweenTarget, at: number, d = 1.6, y = -28) => tl.to(s, { autoAlpha: 0, y, duration: d, ease: "power2.in" }, at);
      const rest = mobile ? { x: 0, y: -0.42 } : { x: 0.9, y: 0 };

      // Scena 1: telefon obraca się od pleców do ekranu, potem linia skanu odsłania dane.
      tl.to(pose, { ...rest, z: 0, rx: 0.05, ry: -2.45, rz: 0.05, duration: 8, ease: "power2.out" }, 0)
        .to(pose, { ry: -0.44, rx: 0.03, rz: -0.03, duration: 7, ease: "power1.inOut" }, 7)
        .to(pose, { ry: -0.24, scan: 1, duration: 7 }, 14);
      show("[data-s1='0']", 1.5); hide("[data-s1='0']", 6.5);
      show("[data-s1='1']", 8); hide("[data-s1='1']", 13);
      show("[data-s1='2']", 14.5); hide("[data-s1='2']", 22);
      gsap.utils.toArray<HTMLElement>("[data-callout]").forEach((c, i) => { show(c, 16 + i * 1.4, 1.6, 18); hide(c, 22, 1.2); });
      tl.to(pose, { x: 0, y: 0, z: mobile ? 2.4 : 3.4, ry: 0, rx: 0, rz: 0, duration: 5, ease: "power2.in" }, 22).to("[data-phone-wrap]", { autoAlpha: 0, duration: 2.4 }, 24.6);

      // Scena 2: biuro i podjazd kamery do monitora.
      tl.set(cam, { on: 1 }, 23.5)
        .fromTo("[data-office]", { autoAlpha: 0 }, { autoAlpha: 1, duration: 3.4 }, 24)
        .to(cam, { p: 1, duration: 17, ease: "power2.inOut" }, 28);
      show("[data-s2]", 26.5); hide("[data-s2]", 32.5);
      tl.fromTo("[data-monitor-ui]", { autoAlpha: 0 }, { autoAlpha: 1, duration: 2 }, 28);
      gsap.utils.toArray<HTMLElement>("[data-step]").forEach((s, i) => {
        const at = 32 + i * 2.3;
        tl.fromTo(s, { opacity: 0.28 }, { opacity: 1, duration: 0.8 }, at)
          .fromTo(s.querySelector("[data-tick]"), { scale: 0 }, { scale: 1, duration: 0.9, ease: "back.out(1.6)" }, at + 0.6)
          .fromTo("[data-progress]", { scaleX: i / 6 }, { scaleX: (i + 1) / 6, duration: 2.1, immediateRender: i === 0 }, at);
      });

      // Scena 3: panele wychodzą z ekranu w przestrzeń.
      tl.to("[data-monitor]", { autoAlpha: 0, duration: 2 }, 48.5)
        .to("[data-photo]", { opacity: 0, duration: 3 }, 48)
        .fromTo("[data-haze]", { opacity: 0 }, { opacity: 1, duration: 3 }, 47.5);
      show("[data-s3-title]", 49.5);
      const panels = gsap.utils.toArray<HTMLElement>("[data-panel]");
      if (mobile) {
        panels.forEach((p, i) => {
          const at = 51 + i * 3.6;
          tl.fromTo(p, { autoAlpha: 0, z: -420, y: 60 }, { autoAlpha: 1, z: 0, y: 0, duration: 1.5, ease: "power2.out" }, at);
          tl.to(p, { autoAlpha: 0, z: 160, y: -50, duration: 1.3, ease: "power2.in" }, at + 2.7);
        });
      } else {
        tl.fromTo("[data-rig]", { rotateY: 9, rotateX: 4 }, { rotateY: -6, rotateX: -1, duration: 23 }, 50);
        panels.forEach((p, i) => {
          tl.fromTo(p, { autoAlpha: 0, z: -900, y: 80 }, { autoAlpha: 1, z: [0, -40, 0, -20, 30, 0][i], y: 0, duration: 5, ease: "power3.out" }, 50.5 + i * 2);
          tl.to(p, { autoAlpha: 0, z: 420, duration: 3, ease: "power2.in" }, 70 + (i % 3) * 0.5);
        });
      }
      hide("[data-s3-title]", 71.5);

      // Scena 4: dla kogo.
      tl.to("[data-office]", { autoAlpha: 0, duration: 3 }, 72.5);
      show("[data-s4]", 74.5);
      gsap.utils.toArray<HTMLElement>("[data-who]").forEach((w, i) => {
        const at = 75.5 + i * 3.4;
        tl.fromTo(w, { opacity: 0.42 }, { opacity: 1, duration: 1 }, at);
        tl.fromTo(w.querySelector("[data-who-line]"), { scaleX: 0 }, { scaleX: 1, duration: 3 }, at);
        if (i < 3) tl.to(w, { opacity: 0.42, duration: 1 }, at + 3.2);
      });
      hide("[data-s4]", 89.8);

      // Scena 5: finał.
      show("[data-s5]", 91.5, 2.5, 20);
      tl.fromTo("[data-s5] .mark-c", { strokeDashoffset: 1.12 }, { strokeDashoffset: 0, duration: 2.6, ease: "power2.inOut" }, 93);
      show("[data-s5-text]", 94.5, 2);
      tl.to({}, { duration: 2 }, 98);
    }, el);

    const resize = () => {
      size = { w: stage.clientWidth, h: stage.clientHeight };
      phone?.resize(size.w, size.h);
      paintOffice();
      paintPhone();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    // Three.js wczytujemy dopiero, gdy scena się zbliża. Brak WebGL = historia działa dalej z gotowym obrazem.
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      try {
        const family = getComputedStyle(document.body).fontFamily;
        const [mod] = await Promise.all([import("./phone-scene"), document.fonts.load(`600 40px ${family}`)]);
        if (dead) return;
        phone = mod.createPhone(canvas, family);
        phone.resize(size.w, size.h);
        paintPhone();
      } catch {
        if (dead) return;
        el.dataset.nogl = "true";
        paintPhone();
      }
    }, { rootMargin: "60% 0px" });
    io.observe(el);
    const lights = mobile ? [] : gsap.utils.toArray<HTMLElement>("[data-panel] .glass", el).map((p) => attachLight(p));

    return () => {
      dead = true;
      io.disconnect();
      ro.disconnect();
      lights.forEach((off) => off());
      ctx.revert();
      phone?.dispose();
      photo.style.transform = monitor.style.transform = "";
    };
  }, [reduced, mobile]);

  const st = demo.market.stats!;
  const pos = (v: number) => clamp01((v - st.min * 0.97) / (st.max * 1.03 - st.min * 0.97)) * 100;

  return (
    <section ref={root} id="jak-dziala" data-mode={mode} aria-labelledby="cine-title" className="cine relative bg-base">
      <h2 id="cine-title" className="sr-only">Jak działa DealCheck</h2>
      <div data-stage className="cine-stage">
        <div data-office className="cine-office" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- zdjęcie jest przekształcane macierzą, więc potrzebuje stałych wymiarów */}
          <img data-photo src="/scene/office.webp" srcSet="/scene/office-m.webp 1280w, /scene/office.webp 2048w" sizes="(max-width: 820px) 1280px, 2048px" width={PHOTO.w} height={PHOTO.h} loading="lazy" decoding="async" alt="" />
          <div data-haze className="cine-haze" />
          <div data-monitor className="cine-monitor" style={mobile ? { width: 640, height: 400 } : { width: 1280, height: 720 }}>
            <MonitorUi price={formatPln(pricePln)} mobile={mobile} />
          </div>
        </div>
        <div data-phone-wrap className="cine-phone" aria-hidden>
          <canvas data-phone className="block size-full" />
          {/* eslint-disable-next-line @next/next/no-img-element -- obraz zapasowy, pobierany tylko bez WebGL */}
          <img data-phone-still src="/scene/phone.webp" width={498} height={983} loading="lazy" decoding="async" alt="" />
        </div>

        <div className="cine-scene shell">
          {[
            ["Ogłoszenie wygląda dobrze.", "Ładne zdjęcia i rozsądna cena to jeszcze za mało, żeby podjąć decyzję."],
            ["Szczegóły giną w opisie.", "Kondycja baterii, blokada konta, naprawy. O części z nich sprzedawca w ogóle nie wspomina."],
            ["DealCheck czyta je za Ciebie.", "Wyłapuje to, co ważne, i pokazuje, czego w ogłoszeniu brakuje."],
          ].map(([h, p], i) => (
            <div key={h} data-s1={i} className="cine-copy">
              <p className="text-[clamp(1.9rem,4.4vw,3.5rem)] leading-[1.06] font-[560] tracking-[-0.03em] text-balance">{h}</p>
              <p className="mt-4 max-w-[34ch] text-[1.05rem] text-soft sm:text-[1.15rem]">{p}</p>
            </div>
          ))}
          <ul className="cine-callouts">
            {[["green", "9% poniżej mediany"], ["green", "Bateria 89%"], ["green", "Bez blokady iCloud"], ["yellow", "Brak ładowarki"]].map(([b, t], i) => (
              <li key={t} data-callout className={cx("glass flex items-center gap-2 rounded-full px-4 py-2.5 text-[0.95rem]", i > 1 && "max-[820px]:hidden")}>
                <BandIcon band={b as "green"} className="size-[1.1em]" /> {t}
              </li>
            ))}
            <li data-callout className="pl-4 text-[0.95rem] text-mute">Ogłoszenie przykładowe</li>
          </ul>
        </div>

        <div className="cine-scene shell">
          <div data-s2 className="cine-copy cine-low">
            <p className="text-[clamp(1.9rem,4.4vw,3.5rem)] leading-[1.06] font-[560] tracking-[-0.03em] text-balance">Wklejasz link albo treść.</p>
            <p className="mt-4 max-w-[34ch] text-[1.05rem] text-ink/85 sm:text-[1.15rem]">Resztę sprawdza DealCheck, krok po kroku.</p>
          </div>
        </div>

        <div className="cine-scene shell flex flex-col justify-center">
          <p data-s3-title className="cine-title text-[clamp(1.7rem,3.4vw,2.7rem)] leading-tight font-[560] tracking-[-0.03em]">Sześć odpowiedzi w jednym raporcie<span className="mt-1.5 block text-[1rem] font-[450] tracking-normal text-mute">Dane przykładowe</span></p>
          <div className="cine-space">
            <div data-rig className="cine-rig">
              <Panel title="Analiza ceny" className="md:col-span-5">
                <p className="text-[1.9rem] font-[580] tracking-[-0.03em]">{formatPln(pricePln)}</p>
                <div className="relative mt-5 h-8" aria-hidden>
                  <span className="absolute inset-x-0 top-1/2 h-px bg-white/20" />
                  {st.observations.map((o, i) => <span key={i} className="absolute top-1/2 size-2 -translate-1/2 rounded-full bg-white/40" style={{ left: `${pos(o.price)}%` }} />)}
                  <span className="absolute top-0 h-full w-0.5 bg-white/70" style={{ left: `${pos(st.median)}%` }} />
                  <span className="absolute top-1/2 size-4 -translate-1/2 rounded-full bg-good ring-4 ring-[#1d2022]" style={{ left: `${pos(pricePln)}%` }} />
                </div>
                <p className="mt-2 text-[0.95rem] text-soft">Mediana podobnych ofert: {formatPln(st.median)}</p>
              </Panel>
              <Panel title="Parametry produktu" className="md:col-span-4">
                <dl className="grid gap-2 text-[0.95rem]">
                  {demo.product.specs.filter((s) => ["Pamięć", "Kondycja baterii", "Procesor", "Ekran"].includes(s.label)).map((s) => (
                    <div key={s.label} className="flex justify-between gap-3"><dt className="text-soft">{s.label}</dt><dd className="font-[540]">{s.value}</dd></div>
                  ))}
                </dl>
              </Panel>
              <Panel title="Kompletność ogłoszenia" className="md:col-span-3">
                <p className="text-[1.9rem] font-[580]">{demo.scores.completeness.value}</p>
                <div className="mt-2"><ScoreScale value={demo.scores.completeness.value} band={demo.scores.completeness.band} label="Kompletność" /></div>
                <p className="mt-3 text-[0.95rem] text-soft">Znamy cenę, stan, baterię i zawartość zestawu.</p>
              </Panel>
              <Panel title="Potencjalne ryzyka" className="md:col-span-4">
                <BandTag band="green">Bez sygnałów ostrzegawczych</BandTag>
                <p className="mt-2 text-[0.95rem] text-soft">To nie jest gwarancja. Raport podpowiada, co i tak sprawdzić na miejscu.</p>
              </Panel>
              <Panel title="Zalety i wady" className="md:col-span-4">
                <ul className="grid gap-1.5 text-[0.95rem]">
                  <li className="flex gap-2"><Plus className="mt-1 size-4 shrink-0 text-good" aria-hidden />Paragon z numerem IMEI</li>
                  <li className="flex gap-2"><Plus className="mt-1 size-4 shrink-0 text-good" aria-hidden />Możliwy odbiór osobisty</li>
                  <li className="flex gap-2"><Minus className="mt-1 size-4 shrink-0 text-bad" aria-hidden />Bez ładowarki w zestawie</li>
                </ul>
              </Panel>
              <Panel title="Rekomendacja" className="md:col-span-4">
                <div className="flex items-baseline gap-3"><span className="text-[1.9rem] font-[580]">{demo.scores.deal.value}</span><BandTag band={demo.scores.deal.band}>{demo.recommendation.title}</BandTag></div>
                <p className="mt-2 text-[0.95rem] text-soft">Zawsze z uzasadnieniem i kolejnymi krokami.</p>
              </Panel>
            </div>
          </div>
        </div>

        <div className="cine-scene shell flex items-center">
          <div data-s4 className="grid w-full gap-8 md:grid-cols-[1fr_1.35fr] md:gap-16">
            <p className="text-[clamp(1.9rem,4.4vw,3.5rem)] leading-[1.06] font-[560] tracking-[-0.03em] text-balance">Dla kogo jest DealCheck</p>
            <ul className="grid gap-5 md:gap-7">
              {AUDIENCE.map(([h, p]) => (
                <li key={h} data-who className="relative pt-4">
                  <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-white/12"><span data-who-line className="absolute inset-0 origin-left bg-white/70" /></span>
                  <p className="text-[1.25rem] font-[560] tracking-[-0.02em] sm:text-[1.5rem]">{h}</p>
                  <p className="mt-1 max-w-[52ch] text-soft">{p}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="cine-scene shell flex items-center justify-center text-center">
          <div data-s5 className="flex flex-col items-center">
            <Mark draw className="size-20 sm:size-24" />
            <div data-s5-text className="flex flex-col items-center">
              <p className="mt-6 text-[1.5rem] font-[620] tracking-[-0.03em]">DealCheck</p>
              <p className="mt-3 max-w-[18ch] text-[clamp(2rem,5vw,3.6rem)] leading-[1.05] font-[560] tracking-[-0.035em] text-balance">Kupuj świadomie. Sprawdzaj, zanim zapłacisz.</p>
              <ButtonLink href="/analiza" className="mt-9 min-h-14 px-8 text-[1.05rem]">Rozpocznij darmową analizę</ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Panel({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <div data-panel className={cx("cine-panel", className)}>
      <div className="glass h-full rounded-l p-5 sm:p-6">
        <p className="mb-3 text-[1.02rem] font-[560]">{title}</p>
        {children}
      </div>
    </div>
  );
}

function MonitorUi({ price, mobile }: { price: string; mobile: boolean }) {
  return (
    <div data-monitor-ui className={cx("flex h-full flex-col bg-[#141618]", mobile ? "p-8" : "p-14")}>
      <div className="flex items-center justify-between">
        <span className={cx("flex items-center gap-3 font-[620]", mobile ? "text-[26px]" : "text-[28px]")}><Mark className="size-9" />DealCheck</span>
        <span className={cx("text-mute", mobile ? "text-[20px]" : "text-[21px]")}>Dane przykładowe</span>
      </div>
      <div className={cx("mt-auto grid items-end", mobile ? "" : "grid-cols-[1fr_1.15fr] gap-16")}>
        {!mobile && (
          <div>
            <p className="text-[25px] text-soft">Analizowana oferta</p>
            <p className="mt-2 text-[56px] leading-[1.05] font-[580] tracking-[-0.03em]">iPhone 13<br />128 GB</p>
            <p className="mt-5 text-[36px] font-[560]">{price}</p>
          </div>
        )}
        <ul className={mobile ? "grid gap-1.5" : "grid gap-5"}>
          {STEPS.map((s) => (
            <li key={s} data-step className={cx("flex items-center gap-4", mobile ? "text-[24px]" : "text-[29px]")}>
              <span className={cx("grid shrink-0 place-items-center rounded-full bg-white/10", mobile ? "size-8" : "size-10")}><span data-tick className="grid"><Check className="size-6 text-good" strokeWidth={2.6} /></span></span>
              {s}
            </li>
          ))}
        </ul>
      </div>
      <div className={cx("h-1.5 overflow-hidden rounded-full bg-white/10", mobile ? "mt-5" : "mt-12")}><div data-progress className="h-full origin-left rounded-full bg-ink" /></div>
    </div>
  );
}
