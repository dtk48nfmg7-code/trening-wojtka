import type { Metadata } from "next";
import Link from "next/link";
import { AnalysisRow } from "@/components/app/analysis-row";
import { Empty, PageHead } from "@/components/app/page-head";
import { LinkForm } from "@/components/marketing/link-form";
import { BandIcon } from "@/components/ui/band";
import { ButtonLink } from "@/components/ui/glass";
import { formatPln, plural } from "@/core/text";
import { requireUser } from "@/server/auth";
import { balance } from "@/server/billing";
import { listAnalyses } from "@/server/services/analyses";
import { watchlist } from "@/server/services/offers";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Page() {
  const user = await requireUser("/app");
  const [rows, watched, credits] = await Promise.all([listAnalyses(user.id, 5), watchlist(user.id), balance(user.id)]);
  return (
    <>
      <PageHead title={`Cześć, ${user.name}`}>
        {credits > 0 ? `Masz ${credits} ${plural(credits, "dostępną analizę", "dostępne analizy", "dostępnych analiz")}.` : <>Nie masz dostępnych analiz. <Link href="/app/konto" className="link text-ink">Zobacz pakiety</Link></>}
      </PageHead>
      <LinkForm />
      <p className="-mt-1 text-[0.98rem] text-soft">Nie masz linku? <Link href="/analiza" className="link text-ink">Wklej treść lub dodaj zrzuty</Link></p>

      <div className="mt-12 grid items-start gap-x-14 gap-y-12 xl:grid-cols-[1fr_19rem]">
        <section aria-labelledby="ostatnie">
          <div className="flex items-baseline justify-between"><h2 id="ostatnie" className="text-[1.45rem]">Ostatnie analizy</h2>{rows.length > 0 && <Link href="/app/analizy" className="link text-[0.98rem] text-soft">Wszystkie</Link>}</div>
          {rows.length ? <ul className="mt-2">{rows.map((r) => <AnalysisRow key={r.id} row={r} />)}</ul> : (
            <div className="mt-5"><Empty title="Tu pojawią się Twoje raporty" action={<ButtonLink href="/demo/iphone-13" variant="glass">Zobacz przykładowy raport</ButtonLink>}>Wklej link do pierwszego ogłoszenia. Raport zapiszemy na koncie, więc wrócisz do niego z każdego urządzenia.</Empty></div>
          )}
        </section>
        <section aria-labelledby="obserwowane">
          <div className="flex items-baseline justify-between"><h2 id="obserwowane" className="text-[1.45rem]">Watchlist</h2>{watched.length > 0 && <Link href="/app/watchlist" className="link text-[0.98rem] text-soft">Otwórz</Link>}</div>
          {watched.length ? (
            <ul className="mt-2">
              {watched.slice(0, 5).map((o) => {
                const last = o.snapshots.at(-1);
                return (
                  <li key={o.id} className="flex items-center gap-3 border-b border-line py-4">
                    <BandIcon band={o.analysis?.report.scores.deal.band ?? "gray"} />
                    <span className="min-w-0 flex-1"><Link href={o.analysis ? `/app/analizy/${o.analysis.id}` : "/app/watchlist"} className="block truncate rounded-s font-[540] hover:underline">{o.title}</Link></span>
                    <span className="text-soft">{last?.price == null ? "–" : formatPln(last.price)}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-4 text-soft">Otwórz raport i wybierz „Obserwuj”, żeby śledzić cenę oferty.</p>}
        </section>
      </div>
    </>
  );
}
