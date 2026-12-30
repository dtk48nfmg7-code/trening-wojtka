import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { z } from "zod";
import { ComparePicker } from "@/components/app/compare-picker";
import { PageHead } from "@/components/app/page-head";
import { DemoTag } from "@/components/report/report-view";
import { BandIcon, SCORE_HINT, SCORE_NAME, ScoreScale } from "@/components/ui/band";
import { Glass } from "@/components/ui/glass";
import { compareReports } from "@/core/compare";
import { DEMOS, findDemo } from "@/core/demo";
import { formatPct, formatPln } from "@/core/text";
import type { Report, ScoreKey } from "@/core/types";
import { formatDay } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { getAnalysesByIds, listAnalyses } from "@/server/services/analyses";

export const metadata: Metadata = { title: "Porównywarka" };

interface Item { id: string; href: string; report: Report; pricePln: number | null }

export default async function Page({ searchParams }: PageProps<"/app/porownywarka">) {
  const user = await requireUser("/app/porownywarka");
  const { o } = await searchParams;
  const ids = [...new Set((typeof o === "string" ? o : "").split(",").filter(Boolean))].slice(0, 4);
  const [mine, chosen] = await Promise.all([listAnalyses(user.id, 60), getAnalysesByIds(user.id, ids.filter((i) => z.uuid().safeParse(i).success))]);
  const items = ids.flatMap((id): Item[] => {
    const demo = id.startsWith("demo:") ? findDemo(id.slice(5)) : null;
    if (demo) return [{ id, href: `/demo/${demo.slug}`, report: demo.report, pricePln: demo.pricePln }];
    const a = chosen.find((x) => x.id === id);
    return a ? [{ id, href: `/app/analizy/${id}`, report: a.report, pricePln: a.pricePln }] : [];
  });
  const choices = [
    ...mine.map((a) => ({ id: a.id, title: a.report.headline, note: `${a.pricePln === null ? "Cena nieznana" : formatPln(a.pricePln)} · ${formatDay(a.createdAt)}`, demo: false })),
    ...DEMOS.map((d) => ({ id: `demo:${d.slug}`, title: d.report.headline, note: formatPln(d.pricePln), demo: true })),
  ];
  const result = items.length >= 2 ? compareReports(items.map((i) => i.report), items.map((i) => i.pricePln)) : null;

  return (
    <>
      <PageHead title="Porównywarka">Zestaw od dwóch do czterech ofert.{mine.length < 2 && " Dopóki nie masz dwóch własnych analiz, możesz użyć przykładowych."}</PageHead>
      <ComparePicker key={items.length < 2 ? "wybor" : "wynik"} choices={choices} selected={items.map((i) => i.id)} />
      {result ? (
        <>
          <Glass className="mt-8 p-6 sm:p-8">
            <h2 className="text-[1.3rem]">Werdykt</h2>
            <p className="mt-2 max-w-[70ch] text-[1.08rem]">{result.verdict}</p>
            {result.notes.length > 0 && <ul className="mt-4 grid gap-1.5 text-soft">{result.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
            <p className="mt-4 text-[0.95rem] text-mute">Najwyższy wynik nie musi oznaczać najlepszego wyboru dla Ciebie.</p>
          </Glass>
          <Table items={items} winner={result.winner} />
        </>
      ) : (
        <p className="py-10 text-soft">{items.length === 1 ? "Wybierz jeszcze co najmniej jedną ofertę." : "Wybierz oferty z listy powyżej."}</p>
      )}
    </>
  );
}

const tri = (v: boolean | null, yes = "Tak", no = "Nie") => (v === null ? null : v ? yes : no);

function Table({ items, winner }: { items: Item[]; winner: number | null }) {
  const spec = (r: Report, label: string) => r.product.specs.find((s) => s.label === label)?.value ?? null;
  const score = (k: ScoreKey, r: Report) => (
    <span className="grid gap-2"><span className="flex items-center gap-2 text-[1.3rem] font-[560]"><BandIcon band={r.scores[k].band} className="size-[1.1rem]" />{r.scores[k].value ?? <span className="text-mute">–</span>}</span><ScoreScale value={r.scores[k].value} band={r.scores[k].band} label={SCORE_NAME[k]} /></span>
  );
  const rows: [string, string | null, (i: Item) => ReactNode][] = [
    ["Cena", null, (i) => (i.pricePln === null ? null : <span className="text-[1.3rem] font-[560]">{formatPln(i.pricePln)}</span>)],
    ["Wobec mediany rynku", null, ({ report: { market: { stats: s } } }) => (s?.deltaPct == null ? "Brak porównania" : `${formatPct(s.deltaPct)} ${s.deltaPct < 0 ? "poniżej" : "powyżej"}`)],
    ...(["deal", "price", "condition", "completeness", "risk", "confidence"] as const).map((k): [string, string, (i: Item) => ReactNode] => [SCORE_NAME[k], SCORE_HINT[k], (i) => score(k, i.report)]),
    ["Stan", null, (i) => spec(i.report, "Stan")],
    ["Kondycja baterii", null, (i) => spec(i.report, "Kondycja baterii")],
    ["Pamięć", null, (i) => spec(i.report, "Pamięć")],
    ["Ekran", null, (i) => spec(i.report, "Ekran")],
    ["Procesor", null, (i) => spec(i.report, "Procesor")],
    ["Dowód zakupu", null, (i) => tri(i.report.listing.hasProof, "Deklarowany", "Brak")],
    ["Odbiór osobisty", null, (i) => tri(i.report.listing.pickupPossible)],
    ["Sygnały ryzyka", null, (i) => (i.report.risks.length ? i.report.risks.slice(0, 3).map((x) => x.title).join(", ") : "Brak sygnałów")],
  ];
  return (
    <div className="-mx-5 mt-8 overflow-x-auto px-5 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="Tabela porównania">
      <table className="w-full table-fixed border-collapse text-left" style={{ minWidth: `${items.length * 10.5 + 9}rem` }}>
        <thead>
          <tr>
            <th scope="col" className="w-36 border-b border-line pb-4 sm:w-48"><span className="sr-only">Cecha</span></th>
            {items.map((i, n) => (
              <th key={i.id} scope="col" className="border-b border-line pr-5 pb-4 align-bottom font-[450]">
                {i.report.demo && <DemoTag className="mb-2" />}
                {winner === n && <span className="mb-1 block text-[0.92rem] text-good">Najkorzystniejsza w ocenie</span>}
                <Link href={i.href} className="link block text-[1.15rem] font-[560] tracking-[-0.02em]">{i.report.headline}</Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, hint, cell]) => (
            <tr key={label} className="align-top">
              <th scope="row" className="border-b border-line/60 py-4 pr-4 font-[450] text-soft">{label}{hint && <span className="block text-[0.88rem] text-mute">{hint}</span>}</th>
              {items.map((i) => <td key={i.id} className="border-b border-line/60 py-4 pr-5">{cell(i) ?? <span className="text-mute">Brak danych</span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
