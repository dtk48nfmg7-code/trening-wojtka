import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Assistant } from "@/components/app/assistant";
import { OfferActions } from "@/components/app/offer-actions";
import { ReportView } from "@/components/report/report-view";
import { Glass } from "@/components/ui/glass";
import { requireUser } from "@/server/auth";
import { integrations } from "@/server/env";
import { getAnalysis } from "@/server/services/analyses";
import { conversation } from "@/server/services/assistant";

export const metadata: Metadata = { title: "Raport" };

export default async function Page({ params }: PageProps<"/app/analizy/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/app/analizy/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const a = await getAnalysis(user.id, id);
  if (!a) notFound();
  const messages = await conversation(user.id, id);
  return (
    <div className="grid items-start gap-x-10 gap-y-12 2xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 max-w-[920px]">
        <ReportView
          report={a.report}
          pricePln={a.pricePln}
          files={a.files}
          actions={<OfferActions analysisId={a.id} offerId={a.offerId} title={a.report.headline} favorite={a.favorite} watched={a.watched} />}
        />
      </div>
      <Glass role="region" aria-labelledby="ai" className="max-w-[920px] p-5 sm:p-6 2xl:sticky 2xl:top-4">
        <h2 id="ai" className="mb-3 text-[1.2rem]">DealCheck AI</h2>
        <Assistant analysisId={id} initial={messages} aiReady={integrations().ai} className="max-h-[36rem] 2xl:h-[calc(100svh-9rem)] 2xl:max-h-none" />
      </Glass>
    </div>
  );
}
