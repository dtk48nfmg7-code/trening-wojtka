import type { Metadata } from "next";
import Link from "next/link";
import { DemoTag } from "@/components/report/report-view";
import { BandTag, ScoreScale } from "@/components/ui/band";
import { DEMOS } from "@/core/demo";
import { formatPln } from "@/core/text";

export const metadata: Metadata = { title: "Przykładowe raporty" };

export default function Page() {
  return (
    <section className="shell pt-32 pb-24 sm:pt-40">
      <DemoTag />
      <h1 className="mt-4 text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.04] tracking-[-0.035em]">Trzy oferty, trzy różne oceny</h1>
      <p className="mt-5 max-w-[58ch] text-[1.08rem] text-soft">Ogłoszenia i ceny wymyśliliśmy na potrzeby prezentacji. Oceny policzył ten sam silnik, który analizuje prawdziwe oferty.</p>
      <ul className="mt-12 border-t border-line">
        {DEMOS.map((d) => (
          <li key={d.slug} className="border-b border-line">
            <Link href={`/demo/${d.slug}`} className="group grid items-center gap-x-10 gap-y-4 rounded-s py-8 md:grid-cols-[1.2fr_1fr_auto]">
              <span>
                <span className="block text-[1.6rem] font-[560] tracking-[-0.025em] transition-transform duration-300 ease-glide group-hover:translate-x-1.5">{d.report.headline}</span>
                <span className="mt-1 block text-soft">{formatPln(d.pricePln)} · {d.teaser}</span>
              </span>
              <span><BandTag band={d.report.scores.deal.band} className="mb-3">{d.report.recommendation.title}</BandTag><ScoreScale value={d.report.scores.deal.value} band={d.report.scores.deal.band} label="DealCheck Score" /></span>
              <span className="text-[3.2rem] leading-none font-[540] tracking-[-0.05em] md:w-24 md:text-right">{d.report.scores.deal.value ?? "?"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
