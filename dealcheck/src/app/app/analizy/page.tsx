import type { Metadata } from "next";
import { AnalysisRow } from "@/components/app/analysis-row";
import { History } from "@/components/app/history";
import { Empty, PageHead } from "@/components/app/page-head";
import { ButtonLink } from "@/components/ui/glass";
import { requireUser } from "@/server/auth";
import { listAnalyses } from "@/server/services/analyses";

export const metadata: Metadata = { title: "Analizy" };

export default async function Page() {
  const user = await requireUser("/app/analizy");
  const rows = await listAnalyses(user.id, 200);
  return (
    <>
      <PageHead title="Analizy" />
      {rows.length ? (
        <History rows={rows.map((r) => ({ id: r.id, text: `${r.report.headline} ${r.report.listing.title}`, favorite: r.favorite, node: <AnalysisRow row={r} manage /> }))} />
      ) : (
        <Empty title="Nie masz jeszcze analiz" action={<><ButtonLink href="/analiza">Sprawdź ofertę</ButtonLink><ButtonLink href="/demo" variant="glass">Przykładowe raporty</ButtonLink></>}>Każdy raport zapisze się tutaj automatycznie.</Empty>
      )}
    </>
  );
}
