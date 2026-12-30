import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/app/page-head";
import { WatchRow } from "@/components/app/watch-row";
import { ButtonLink } from "@/components/ui/glass";
import { requireUser } from "@/server/auth";
import { watchlist } from "@/server/services/offers";

export const metadata: Metadata = { title: "Watchlist" };

export default async function Page() {
  const user = await requireUser("/app/watchlist");
  const offers = await watchlist(user.id);
  return (
    <>
      <PageHead title="Watchlist">Ceny odświeżasz ręcznie. Pobierzemy je automatycznie tylko ze stron, które na to pozwalają, a w pozostałych przypadkach poprosimy o wpisanie.</PageHead>
      {offers.length ? (
        <ul className="border-t border-line">
          {offers.map((o) => <WatchRow key={o.id} offer={{ id: o.id, title: o.title, url: o.url, snapshots: o.snapshots, analysisId: o.analysis?.id ?? null, band: o.analysis?.report.scores.deal.band ?? "gray" }} />)}
        </ul>
      ) : (
        <Empty title="Nie obserwujesz żadnej oferty" action={<ButtonLink href="/app/analizy" variant="glass">Przejdź do analiz</ButtonLink>}>Otwórz raport i wybierz „Obserwuj”. Zobaczysz tu ostatnią cenę i jej zmiany.</Empty>
      )}
    </>
  );
}
