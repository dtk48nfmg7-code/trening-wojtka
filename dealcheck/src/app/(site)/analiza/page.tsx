import type { Metadata } from "next";
import { z } from "zod";
import { Analyzer } from "@/components/analyze/analyzer";
import { getUser } from "@/server/auth";
import { balance } from "@/server/billing";
import { integrations } from "@/server/env";
import { getAnalysis } from "@/server/services/analyses";
import { pickUrl } from "@/lib/pick-url";

export const metadata: Metadata = { title: "Nowa analiza" };

export default async function Page({ searchParams }: PageProps<"/analiza">) {
  const { url, oferta } = await searchParams;
  const user = await getUser();
  const [credits, previous] = await Promise.all([
    user ? balance(user.id) : null,
    user && z.uuid().safeParse(oferta).success ? getAnalysis(user.id, oferta as string) : null,
  ]);
  const startUrl = typeof url === "string" && url.length <= 2000 ? pickUrl(url) : null;
  return (
    <section className="shell pt-28 pb-24 sm:pt-36">
      <h1 className="text-[clamp(2.1rem,4.6vw,3.4rem)] leading-[1.05] tracking-[-0.035em]">{previous ? "Popraw dane i sprawdź ponownie" : "Sprawdź ogłoszenie"}</h1>
      <p className="mt-4 mb-10 max-w-[58ch] text-[1.08rem] text-soft">Zacznij od linku, treści albo zrzutów ekranu. Resztę danych odczytamy, a Ty je poprawisz.</p>
      <Analyzer
        key={previous?.id ?? startUrl ?? "nowa"}
        signedIn={!!user}
        balance={credits}
        aiReady={integrations().ai}
        startUrl={startUrl}
        existing={previous ? { offerId: previous.offerId, listing: previous.report.listing } : null}
      />
    </section>
  );
}
