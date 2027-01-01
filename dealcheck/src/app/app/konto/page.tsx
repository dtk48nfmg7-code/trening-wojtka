import type { Metadata } from "next";
import { PasswordForm, ProfileForm, SessionActions } from "@/components/app/account-forms";
import { PageHead } from "@/components/app/page-head";
import { Button, Glass } from "@/components/ui/glass";
import { formatGr, PLANS, REVISION_LIMIT, REVISION_WINDOW_H } from "@/core/plans";
import { plural } from "@/core/text";
import { formatTime } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { balance, getPaymentProvider, ledger } from "@/server/billing";
import { integrations } from "@/server/env";

export const metadata: Metadata = { title: "Konto i pakiet" };
const KIND = { free: "Darmowa analiza", analysis: "Analiza", purchase: "Zakup", admin: "Przyznane przez obsługę" } as const;

export default async function Page() {
  const user = await requireUser("/app/konto");
  const [credits, entries] = await Promise.all([balance(user.id), ledger(user.id)]);
  const on = integrations();
  const paid = getPaymentProvider() !== null;
  const used = entries.filter((e) => e.kind === "analysis").length;
  const STATUS: [string, boolean, string][] = [
    ["Model językowy asystenta", on.ai, "Odpowiadają reguły oparte na raporcie"],
    ["Ceny z eBay", on.ebay, "Potrzebny klucz API"],
    ["Ceny z Allegro", on.allegro, "Potrzebna aplikacja zweryfikowana przez Allegro"],
    ["Płatności", paid, "Zakup pakietów nie działa w wersji beta"],
  ];
  return (
    <>
      <PageHead title="Konto i pakiet" />
      <Glass className="grid gap-6 p-6 sm:p-8 md:grid-cols-[auto_1fr] md:items-center md:gap-12">
        <div><p className="text-soft">Dostępne analizy</p><p className="mt-1 text-[4.6rem] leading-none font-[540] tracking-[-0.05em]">{credits}</p></div>
        <p className="max-w-[56ch] text-soft">Analizę odejmujemy dopiero po zapisaniu raportu. Raport bez oceny, nieudana próba i identyczne zapytanie w ciągu doby nic nie kosztują, a tę samą ofertę możesz poprawić bezpłatnie {REVISION_LIMIT} razy w ciągu {REVISION_WINDOW_H} godzin.</p>
      </Glass>

      <section aria-labelledby="pakiety" className="mt-14">
        <h2 id="pakiety" className="text-[1.5rem]">Pakiety</h2>
        <p className="mt-1 text-soft">{paid ? "Wybierz pakiet." : "Płatności nie są jeszcze włączone, więc pakietów nie można kupić. Ceny są robocze."}</p>
        <ul className="mt-5 border-t border-line">
          {PLANS.map((p) => (
            <li key={p.id} className="grid items-center gap-x-8 gap-y-3 border-b border-line py-6 sm:grid-cols-[1fr_auto_auto]">
              <div><h3 className="text-[1.2rem]">{p.name}: {p.analyses} {plural(p.analyses, "analiza", "analizy", "analiz")}{p.recurring && " miesięcznie"}</h3><p className="mt-1 text-soft">{p.description}</p></div>
              <p className="text-[1.45rem] font-[560] tracking-[-0.025em]">{formatGr(p.priceGr)}{p.recurring && <span className="text-[0.98rem] font-[450] tracking-normal text-mute"> / mies.</span>}</p>
              <Button variant="glass" disabled className="w-fit">Wkrótce</Button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="historia" className="mt-14">
        <h2 id="historia" className="text-[1.5rem]">Historia wykorzystania</h2>
        <p className="mt-1 text-soft">Wykorzystane analizy: {used}</p>
        <ul className="mt-4 border-t border-line">
          {entries.map((e) => (
            <li key={e.id} className="flex items-baseline justify-between gap-4 border-b border-line py-3.5">
              <span className="min-w-0"><span className="block truncate font-[520]">{e.kind === "analysis" ? e.note : KIND[e.kind]}</span><span className="text-[0.93rem] text-mute">{formatTime(e.createdAt)}</span></span>
              <span className="font-[560]">{e.delta > 0 ? `+${e.delta}` : `−${-e.delta}`}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-14 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <section aria-labelledby="profil"><h2 id="profil" className="mb-5 text-[1.5rem]">Profil</h2><ProfileForm name={user.name} email={user.email} /></section>
        <section aria-labelledby="haslo"><h2 id="haslo" className="mb-5 text-[1.5rem]">Hasło</h2><PasswordForm /></section>
        <section aria-labelledby="integracje">
          <h2 id="integracje" className="mb-3 text-[1.5rem]">Stan integracji</h2>
          <ul>{STATUS.map(([k, ok, off]) => <li key={k} className="flex justify-between gap-6 border-b border-line/60 py-3"><span>{k}</span><span className="text-right text-soft">{ok ? "Aktywne" : off}</span></li>)}</ul>
        </section>
        <section aria-labelledby="sesja"><h2 id="sesja" className="mb-5 text-[1.5rem]">Sesja</h2><SessionActions /></section>
      </div>
    </>
  );
}
