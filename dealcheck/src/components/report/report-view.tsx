import { Check, ExternalLink, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { BandIcon, BandTag, SCORE_HINT, SCORE_NAME, ScoreScale } from "@/components/ui/band";
import { Disclosure } from "@/components/ui/disclosure";
import { Glass } from "@/components/ui/glass";
import { formatPct, formatPln, plural } from "@/core/text";
import { BAND_LABEL, type Band, type Report, type Score, type Severity } from "@/core/types";
import { cx } from "@/lib/cx";
import { formatDay } from "@/lib/dates";
import { CopyQuestions } from "./copy-questions";
import { PriceChart } from "./price-chart";

const SEVERITY: Record<Severity, { band: Band; label: string }> = {
  critical: { band: "red", label: "Krytyczne" },
  high: { band: "red", label: "Poważne" },
  medium: { band: "yellow", label: "Do wyjaśnienia" },
  low: { band: "gray", label: "Drobne" },
};
const STATUS = { ok: "Dane pobrane", empty: "Brak danych", not_configured: "Nieaktywne", error: "Błąd źródła" } as const;

export function DemoTag({ className }: { className?: string }) {
  return <span className={cx("inline-flex items-center rounded-full bg-[#33353a] px-3 py-1 text-[0.88rem] font-[540] text-ink", className)}>Dane przykładowe</span>;
}

export function ReportView({ report: r, pricePln, actions, files }: { report: Report; pricePln: number | null; actions?: ReactNode; files?: { id: string; kind: string }[] }) {
  const st = r.market.stats;
  const { deal, confidence } = r.scores;
  const missing = r.completeness.filter((c) => !c.present);
  const safeUrl = r.listing.url;

  return (
    <article>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-3 text-[0.95rem] text-mute">
            {r.demo && <DemoTag />}
            <span>{r.demo ? "Raport liczy ten sam silnik co prawdziwe analizy" : `Analiza z ${formatDay(r.createdAt)}`}</span>
          </div>
          <h1 className="text-[clamp(2rem,4.6vw,3.3rem)] leading-[1.05] tracking-[-0.035em] break-words">{r.headline}</h1>
          {safeUrl && <a href={safeUrl} target="_blank" rel="noopener noreferrer nofollow" className="link mt-3 inline-flex items-center gap-1.5 text-[0.98rem] text-soft">Otwórz ogłoszenie <ExternalLink className="size-4" aria-hidden /></a>}
        </div>
        <p className="text-[clamp(1.6rem,3vw,2.2rem)] font-[560] tracking-[-0.03em]">{pricePln === null ? <span className="text-mute">Cena nieznana</span> : formatPln(pricePln)}</p>
      </header>
      {actions && <div className="mt-6">{actions}</div>}

      <Glass className="mt-7 p-6 sm:p-9">
        <div className="grid items-center gap-x-12 gap-y-7 md:grid-cols-[auto_1fr]">
          <div>
            <p className="text-[1rem] text-soft">DealCheck Score</p>
            <p className="mt-1 text-[clamp(4.6rem,10vw,7rem)] leading-[0.92] font-[540] tracking-[-0.055em]">{deal.value ?? <span className="text-mute">?</span>}</p>
          </div>
          <div>
            <BandTag band={deal.band} className="text-[1rem] text-soft">{BAND_LABEL[deal.band]}</BandTag>
            <p className="mt-2 text-[clamp(1.45rem,2.6vw,2rem)] leading-[1.15] font-[560] tracking-[-0.025em] text-balance">{r.recommendation.title}</p>
            <p className="mt-3 max-w-[62ch] text-[1.05rem] text-soft">{r.summary}</p>
          </div>
        </div>
        <div className="mt-8"><ScoreScale value={deal.value} band={deal.band} label="DealCheck Score" size="l" /></div>
        <p className="mt-4 text-[0.95rem] text-soft">
          {r.partial && deal.value !== null && "Ocena częściowa, bez porównania cen. "}
          Confidence Score {confidence.value ?? "–"}/100 mówi, jak dobre mamy dane. Nie podnosi oceny oferty.
        </p>
      </Glass>

      <section aria-labelledby="oceny" className="mt-12">
        <h2 id="oceny" className="text-[1.5rem]">Oceny cząstkowe</h2>
        <div className="mt-3 divide-y divide-line border-y border-line">
          {(["price", "condition", "completeness", "risk", "confidence"] as const).map((k) => <ScoreRow key={k} score={r.scores[k]} />)}
        </div>
        <details className="group mt-4 text-[0.98rem] text-soft">
          <summary className="link w-fit rounded-s">Jak powstał DealCheck Score</summary>
          <Reasons score={deal} className="mt-3 max-w-xl" />
        </details>
      </section>

      <div className="mt-12 divide-y divide-line border-y border-line">
        <Disclosure title="Analiza ceny" open aside={<Aside>{st?.deltaPct != null ? (Math.abs(st.deltaPct) < 0.005 ? "równo z medianą" : `${formatPct(st.deltaPct)} ${st.deltaPct < 0 ? "poniżej" : "powyżej"} mediany`) : "brak porównania"}</Aside>}>
          {st ? (
            <div className="grid gap-7">
              <PriceChart stats={st} price={pricePln} />
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                <Stat label="Cena ogłoszenia" value={pricePln === null ? "nieznana" : formatPln(pricePln)} />
                <Stat label="Średnia" value={formatPln(st.mean)} />
                <Stat label="Mediana" value={formatPln(st.median)} />
                <Stat label="Najniższa" value={formatPln(st.min)} />
                <Stat label="Najwyższa" value={formatPln(st.max)} />
                <Stat label="Różnica do mediany" value={pricePln === null ? "nieznana" : `${pricePln > st.median ? "+" : pricePln < st.median ? "−" : ""}${formatPln(Math.abs(pricePln - st.median))}`} />
              </dl>
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabela ofert użytych do porównania">
                <table className="w-full min-w-[30rem] text-left text-[0.95rem]">
                  <caption className="pb-2 text-left text-soft">{st.count} {plural(st.count, "oferta użyta", "oferty użyte", "ofert użytych")} do porównania{st.rejected ? `, ${st.rejected} ${plural(st.rejected, "odrzucona", "odrzucone", "odrzuconych")} jako nieporównywalne` : ""}</caption>
                  <thead className="text-mute"><tr>{["Cena", "Oferta", "Źródło", "Data"].map((h) => <th key={h} scope="col" className="border-b border-line py-2 pr-4 font-[480]">{h}</th>)}</tr></thead>
                  <tbody>
                    {st.observations.map((o, i) => (
                      <tr key={i} className="border-b border-line/60">
                        <td className="py-2.5 pr-4 font-[560] whitespace-nowrap">{formatPln(o.price)}</td>
                        <td className="py-2.5 pr-4">{o.url ? <a className="link" href={o.url} target="_blank" rel="noopener noreferrer nofollow">{o.title}</a> : o.title}</td>
                        <td className="py-2.5 pr-4 text-soft">{o.source}</td>
                        <td className="py-2.5 whitespace-nowrap text-soft">{formatDay(o.observedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <p className="max-w-[62ch] text-soft">Mamy mniej niż trzy porównywalne oferty tego modelu, więc nie podajemy ceny rynkowej. Nie zgadujemy. Dodaj podobne ogłoszenia i uruchom analizę ponownie.</p>
          )}
          <h3 className="mt-8 mb-2 text-[1.02rem]">Skąd są ceny</h3>
          <ul className="grid gap-2 text-[0.95rem]">
            {r.market.sources.map((s) => (
              <li key={s.id} className="flex flex-wrap gap-x-3"><span className="font-[540]">{s.label}</span><span className="text-soft">{s.status === "ok" ? s.note : `${STATUS[s.status]}. ${s.note}`}</span></li>
            ))}
          </ul>
        </Disclosure>

        <Disclosure title="Parametry produktu" aside={<Aside>{r.product.recognized ? "model rozpoznany" : "model spoza katalogu"}</Aside>}>
          <div className="grid gap-x-14 gap-y-8 md:grid-cols-2">
            {(["listing", "catalog"] as const).map((origin) => {
              const rows = r.product.specs.filter((s) => s.origin === origin);
              return rows.length ? (
                <div key={origin}>
                  <h3 className="mb-2 text-[1.02rem]">{origin === "listing" ? "Z ogłoszenia" : "Z katalogu"}</h3>
                  <dl>{rows.map((s) => <div key={s.label} className="flex justify-between gap-6 border-b border-line/60 py-2 text-[0.98rem]"><dt className="text-soft">{s.label}</dt><dd className="text-right font-[520]">{s.value}</dd></div>)}</dl>
                </div>
              ) : null;
            })}
          </div>
          <ul className="mt-6 grid max-w-[70ch] gap-1.5 text-[0.95rem] text-soft">{r.product.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          {!!files?.length && (
            <>
              <h3 className="mt-8 mb-3 text-[1.02rem]">Zdjęcia dołączone do analizy</h3>
              <div className="flex flex-wrap gap-3">
                {files.map((f, i) => (
                  <a key={f.id} href={`/api/attachments/${f.id}`} target="_blank" className="overflow-hidden rounded-m">
                    {/* eslint-disable-next-line @next/next/no-img-element -- prywatny plik za sesją, bez optymalizatora */}
                    <img src={`/api/attachments/${f.id}`} alt={`${f.kind === "photo" ? "Zdjęcie produktu" : "Zrzut ekranu"} ${i + 1}`} loading="lazy" className="h-32 w-auto max-w-52 object-cover" />
                  </a>
                ))}
              </div>
            </>
          )}
        </Disclosure>

        <Disclosure title="Kompletność ogłoszenia" aside={<Aside>{missing.length ? `brakuje ${missing.length} z ${r.completeness.length}` : "niczego nie brakuje"}</Aside>}>
          <ul className="grid gap-x-10 gap-y-2.5 sm:grid-cols-2">
            {r.completeness.map((c) => (
              <li key={c.key} className={cx("flex items-center gap-3", !c.present && "text-soft")}>
                {c.present ? <Check className="size-5 text-good" aria-hidden /> : <Minus className="size-5 text-mute" aria-hidden />}
                <span>{c.label}<span className="sr-only">{c.present ? ": jest" : ": brak"}</span></span>
              </li>
            ))}
          </ul>
          {missing.length > 0 && <p className="mt-5 max-w-[62ch] text-[0.95rem] text-soft">Brak informacji nie dowodzi, że coś jest nie tak. To lista rzeczy, o które warto dopytać.</p>}
        </Disclosure>

        <Disclosure title="Potencjalne ryzyka" open={r.risks.some((x) => x.severity === "critical" || x.severity === "high")} aside={<Aside>{r.risks.length ? `${r.risks.length} ${plural(r.risks.length, "sygnał", "sygnały", "sygnałów")}` : "bez sygnałów"}</Aside>}>
          {r.risks.length ? (
            <ul className="grid gap-6">
              {r.risks.map((x) => (
                <li key={x.id} className="grid grid-cols-[1.5rem_1fr] gap-x-4">
                  <BandIcon band={SEVERITY[x.severity].band} className="mt-0.5 size-6" />
                  <div>
                    <p className="font-[580]">{x.title} <span className="ml-1 font-[450] text-mute">{SEVERITY[x.severity].label}</span></p>
                    <p className="mt-1 max-w-[66ch] text-soft">{x.detail}</p>
                    {x.quote && <blockquote className="mt-2 max-w-[60ch] rounded-s bg-black/25 px-3 py-2 text-[0.95rem] text-soft">„{x.quote}”</blockquote>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="max-w-[62ch] text-soft">{r.scores.risk.value === null ? "Bez treści ogłoszenia nie możemy ocenić ryzyka." : "W treści ogłoszenia nie ma znanych sygnałów ostrzegawczych. To nie jest gwarancja bezpieczeństwa: przed zapłatą sprawdź telefon na żywo."}</p>
          )}
        </Disclosure>

        <Disclosure title="Zalety i wady" aside={<Aside>{r.pros.length} i {r.cons.length}</Aside>}>
          <div className="grid gap-x-14 gap-y-8 md:grid-cols-2">
            {([["Zalety", r.pros, Plus, "text-good"], ["Wady", r.cons, Minus, "text-bad"]] as const).map(([h, xs, Icon, color]) => (
              <div key={h}>
                <h3 className="mb-3 text-[1.02rem]">{h}</h3>
                {xs.length ? <ul className="grid gap-2.5">{xs.map((t) => <li key={t} className="flex gap-3"><Icon className={cx("mt-1 size-4 shrink-0", color)} aria-hidden /><span>{t}</span></li>)}</ul> : <p className="text-soft">Nic, co wynikałoby z zebranych danych.</p>}
              </div>
            ))}
          </div>
        </Disclosure>

        <Disclosure title="Co zapytać sprzedawcę?" aside={<Aside>{r.questions.length} {plural(r.questions.length, "pytanie", "pytania", "pytań")}</Aside>}>
          {r.questions.length ? (
            <>
              <ol className="grid gap-5">
                {r.questions.map((q) => <li key={q.text} className="max-w-[66ch]"><p className="font-[540]">{q.text}</p><p className="mt-0.5 text-[0.96rem] text-soft">{q.why}</p></li>)}
              </ol>
              <CopyQuestions text={r.questions.map((q) => q.text).join("\n")} />
            </>
          ) : <p className="text-soft">Ogłoszenie odpowiada na wszystkie nasze standardowe pytania. Potwierdź te informacje przy odbiorze.</p>}
        </Disclosure>

        <Disclosure title="Rekomendacja końcowa" aside={<BandTag band={r.recommendation.band} className="hidden font-[450] text-soft sm:inline-flex" />}>
          <p className="text-[1.25rem] font-[560] tracking-[-0.02em]">{r.recommendation.title}</p>
          <p className="mt-2 max-w-[66ch] text-soft">{r.recommendation.body}</p>
          <ol className="mt-5 grid max-w-[66ch] list-decimal gap-2.5 pl-5 marker:text-mute">{r.recommendation.steps.map((s) => <li key={s} className="pl-2">{s}</li>)}</ol>
          <p className="mt-6 text-[0.95rem] text-mute">Raport opiera się na treści ogłoszenia i zebranych cenach. Nie zastępuje oględzin i nie gwarantuje bezpieczeństwa transakcji.</p>
        </Disclosure>
      </div>
    </article>
  );
}

const Aside = ({ children }: { children: ReactNode }) => <span className="hidden text-[0.98rem] font-[450] tracking-normal text-mute sm:block">{children}</span>;
const Stat = ({ label, value }: { label: string; value: string }) => <div><dt className="text-[0.95rem] text-soft">{label}</dt><dd className="text-[1.25rem] font-[560] tracking-[-0.02em]">{value}</dd></div>;

function ScoreRow({ score: s }: { score: Score }) {
  return (
    <Disclosure
      level={3}
      title={
        <span className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[13.5rem_1fr]">
          <span className="block"><span className="block text-[1.05rem] font-[560]">{SCORE_NAME[s.key]}</span><span className="block text-[0.92rem] font-[430] tracking-normal text-mute">{SCORE_HINT[s.key]}</span></span>
          <span className="block"><ScoreScale value={s.value} band={s.band} label={SCORE_NAME[s.key]} /></span>
        </span>
      }
      aside={<span className="flex w-[4.6rem] items-center justify-end gap-2 text-[1.35rem]"><BandIcon band={s.band} className="size-[1.1rem]" />{s.value ?? "–"}</span>}
    >
      <p className="max-w-[66ch] text-soft">{s.summary}</p>
      <Reasons score={s} className="mt-3 max-w-2xl" />
    </Disclosure>
  );
}

function Reasons({ score, className }: { score: Score; className?: string }) {
  return (
    <ul className={cx("text-[0.98rem]", className)}>
      {score.reasons.map((x) => (
        <li key={x.text} className="flex justify-between gap-6 border-b border-line/60 py-2 last:border-0">
          <span className="text-soft">{x.text}</span>
          {x.points !== undefined && <span className="shrink-0 font-[540]">{x.points > 0 ? "+" : x.points < 0 ? "−" : ""}{Math.abs(x.points)} pkt</span>}
        </li>
      ))}
    </ul>
  );
}
