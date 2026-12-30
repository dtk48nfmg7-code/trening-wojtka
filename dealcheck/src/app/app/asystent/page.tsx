import type { Metadata } from "next";
import Link from "next/link";
import { AnalysisSelect } from "@/components/app/analysis-select";
import { Assistant } from "@/components/app/assistant";
import { Empty, PageHead } from "@/components/app/page-head";
import { BandTag } from "@/components/ui/band";
import { ButtonLink, Glass } from "@/components/ui/glass";
import { formatPln } from "@/core/text";
import { formatDay } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { integrations } from "@/server/env";
import { listAnalyses } from "@/server/services/analyses";
import { conversation } from "@/server/services/assistant";

export const metadata: Metadata = { title: "DealCheck AI" };

export default async function Page({ searchParams }: PageProps<"/app/asystent">) {
  const user = await requireUser("/app/asystent");
  const rows = await listAnalyses(user.id, 60);
  const { o } = await searchParams;
  const current = rows.find((r) => r.id === o) ?? rows[0];
  if (!current)
    return (
      <>
        <PageHead title="DealCheck AI" />
        <Empty title="Asystent potrzebuje raportu" action={<ButtonLink href="/analiza">Sprawdź ofertę</ButtonLink>}>Odpowiada na podstawie Twoich analiz. Gdy sprawdzisz pierwszą ofertę, zapytasz tu o cenę, ryzyko i pytania do sprzedawcy.</Empty>
      </>
    );
  const messages = await conversation(user.id, current.id);
  return (
    <>
      <PageHead title="DealCheck AI">Odpowiada na podstawie raportu i Twoich poprzednich analiz. Nie gwarantuje bezpieczeństwa zakupu.</PageHead>
      <div className="grid items-start gap-6 xl:grid-cols-[19rem_1fr]">
        <div className="grid gap-5">
          <AnalysisSelect value={current.id} options={rows.map((r) => ({ id: r.id, label: `${r.report.headline}${r.pricePln === null ? "" : `, ${formatPln(r.pricePln)}`} (${formatDay(r.createdAt)})` }))} />
          <div>
            <p className="text-[2.6rem] leading-none font-[540] tracking-[-0.05em]">{current.dealScore ?? "?"}</p>
            <BandTag band={current.report.scores.deal.band} className="mt-2">{current.report.recommendation.title}</BandTag>
            <p className="mt-3"><Link className="link text-[0.98rem] text-soft" href={`/app/analizy/${current.id}`}>Otwórz raport</Link></p>
          </div>
        </div>
        <Glass className="p-5 sm:p-7"><Assistant key={current.id} analysisId={current.id} initial={messages} aiReady={integrations().ai} className="h-[min(38rem,62svh)]" /></Glass>
      </div>
    </>
  );
}
