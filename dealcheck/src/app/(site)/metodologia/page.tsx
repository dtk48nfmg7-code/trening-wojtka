import type { Metadata } from "next";
import { MIN_SAMPLE } from "@/core/market";
import { CAPS, DEAL_WEIGHTS, ENGINE_VERSION, THRESHOLDS } from "@/core/scoring";
import { SUSPICIOUS_DISCOUNT } from "@/core/risks";
import { BAND_LABEL, type Band } from "@/core/types";
import { BandIcon } from "@/components/ui/band";

export const metadata: Metadata = { title: "Metodologia" };

const WEIGHTS = [["Cena", DEAL_WEIGHTS.price], ["Ryzyko (odwrócone)", DEAL_WEIGHTS.risk], ["Stan", DEAL_WEIGHTS.condition], ["Kompletność", DEAL_WEIGHTS.completeness]] as const;
const SCORES: [string, string][] = [
  ["Price Score", `Porównuje cenę z medianą co najmniej ${MIN_SAMPLE} ofert tego samego modelu, z tą samą pamięcią i w podobnym stanie. Cena równa medianie daje 60 punktów. Bez próby nie ma oceny.`],
  ["Condition Score", "Opiera się na deklarowanym stanie, kondycji baterii i naprawach. Deklaracja sprzedawcy to nie dowód, więc raport zawsze prosi o potwierdzenie."],
  ["Completeness Score", "Mówi, ile z dziesięciu ważnych informacji podano: od ceny i pamięci po blokadę konta i dowód zakupu."],
  ["Risk Score", "Im niżej, tym lepiej. Rośnie wraz z sygnałami ostrzegawczymi w treści i cenie. Brak informacji sam w sobie nie jest dowodem problemu, więc podnosi wynik tylko nieznacznie."],
  ["Confidence Score", "Ocenia jakość naszych danych, a nie ofertę. Nigdy nie podnosi DealCheck Score. Gdy jest za niski, nie wydajemy oceny łącznej."],
];
const BANDS: [Band, string][] = [
  ["green", `DealCheck Score od ${THRESHOLDS.green} punktów.`],
  ["yellow", `Od ${THRESHOLDS.yellow} do ${THRESHOLDS.green - 1} punktów albo ocena częściowa.`],
  ["red", `Poniżej ${THRESHOLDS.yellow} punktów lub krytyczny sygnał ryzyka.`],
  ["gray", `Confidence Score poniżej ${THRESHOLDS.minConfidence} albo brak kluczowych danych.`],
];

export default function Page() {
  return (
    <div className="shell pt-32 pb-24 sm:pt-40">
      <h1 className="max-w-[18ch] text-[clamp(2.2rem,5.4vw,4rem)] leading-[1.04] tracking-[-0.035em]">Skąd biorą się oceny</h1>
      <p className="mt-5 max-w-[60ch] text-[1.1rem] text-soft">Wynik liczą jawne reguły, a nie model językowy. Te same dane zawsze dają ten sam raport, a każda ocena pokazuje, z czego powstała. Wersja silnika: {ENGINE_VERSION}.</p>

      <section className="mt-16 grid gap-x-16 gap-y-6 md:grid-cols-[1fr_1.6fr]">
        <h2 className="text-[1.7rem]">DealCheck Score</h2>
        <div>
          <p className="max-w-[60ch] text-soft">Średnia ważona czterech ocen. Gdy którejś brakuje, wagi pozostałych rosną proporcjonalnie.</p>
          <dl className="mt-6 grid gap-4">
            {WEIGHTS.map(([k, w]) => (
              <div key={k} className="grid grid-cols-[9.5rem_1fr_3rem] items-center gap-4">
                <dt>{k}</dt>
                <dd aria-hidden className="h-2 overflow-hidden rounded-full bg-white/8"><span className="block h-full rounded-full bg-[#aeb3b9]" style={{ width: `${(w / DEAL_WEIGHTS.price) * 100}%` }} /></dd>
                <dd className="text-right font-[560]">{Math.round(w * 100)}%</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-7 grid max-w-[62ch] list-disc gap-2 pl-5 text-soft marker:text-mute">
            <li>Bez porównania cen wynik nie przekroczy {CAPS.partial} punktów.</li>
            <li>Poważny sygnał ryzyka ogranicza wynik do {CAPS.high}, a krytyczny do {CAPS.critical}.</li>
            <li>Cena niższa od mediany o ponad {Math.abs(SUSPICIOUS_DISCOUNT * 100)}% nie jest nagradzana. Traktujemy ją jak sygnał ostrzegawczy.</li>
          </ul>
        </div>
      </section>

      <section className="mt-16 grid gap-x-16 gap-y-6 md:grid-cols-[1fr_1.6fr]">
        <h2 className="text-[1.7rem]">Oceny cząstkowe</h2>
        <dl className="border-t border-line">{SCORES.map(([k, v]) => <div key={k} className="border-b border-line py-5"><dt className="font-[580]">{k}</dt><dd className="mt-1 max-w-[62ch] text-soft">{v}</dd></div>)}</dl>
      </section>

      <section className="mt-16 grid gap-x-16 gap-y-6 md:grid-cols-[1fr_1.6fr]">
        <h2 className="text-[1.7rem]">Kolory</h2>
        <ul className="grid gap-5">{BANDS.map(([b, t]) => <li key={b} className="flex gap-4"><BandIcon band={b} className="mt-0.5 size-6" /><span><span className="block font-[560]">{BAND_LABEL[b]}</span><span className="text-soft">{t}</span></span></li>)}</ul>
      </section>

      <section className="mt-16 grid gap-x-16 gap-y-6 md:grid-cols-[1fr_1.6fr]">
        <h2 className="text-[1.7rem]">Skąd mamy dane</h2>
        <div className="grid max-w-[62ch] gap-4 text-soft">
          <p>Ceny pochodzą z ofert, które dodasz, z bazy cen podanych przez użytkowników oraz z oficjalnych API, gdy są włączone. Przy każdej wartości pokazujemy źródło i datę.</p>
          <p>Nie pobieramy ogłoszeń z portali, które na to nie pozwalają. Wtedy prosimy o wklejenie treści lub zrzut ekranu.</p>
          <p>Parametry modeli pochodzą z katalogu DealCheck w wersji beta. Przed zakupem porównaj je ze specyfikacją producenta.</p>
        </div>
      </section>
    </div>
  );
}
