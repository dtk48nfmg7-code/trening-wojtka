import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/report/report-view";
import { ButtonLink } from "@/components/ui/glass";
import { findDemo } from "@/core/demo";

export async function generateMetadata({ params }: PageProps<"/demo/[slug]">): Promise<Metadata> {
  const d = findDemo((await params).slug);
  return { title: d ? `Przykład: ${d.report.headline}` : "Przykładowy raport" };
}

export default async function Page({ params }: PageProps<"/demo/[slug]">) {
  const d = findDemo((await params).slug);
  if (!d) notFound();
  return (
    <div className="mx-auto w-full max-w-[940px] px-5 pt-28 pb-24 sm:px-8 sm:pt-36">
      <ReportView report={d.report} pricePln={d.pricePln} />
      <div className="mt-12 flex flex-wrap gap-3">
        <ButtonLink href="/analiza" className="min-h-12 px-6">Sprawdź swoją ofertę</ButtonLink>
        <ButtonLink href="/demo" variant="glass" className="min-h-12 px-6">Inne przykłady</ButtonLink>
      </div>
    </div>
  );
}
