import { formatPln } from "./text";
import type { Report } from "./types";

export interface Comparison {
  winner: number | null;
  verdict: string;
  notes: string[];
}

/** Zestawia 2–4 raporty. Celowo nie ogłasza zwycięzcy, gdy różnica jest mniejsza niż błąd oceny. */
export function compareReports(reports: Report[], prices: (number | null)[]): Comparison {
  const label = (i: number) => {
    const same = reports.filter((r) => r.headline === reports[i].headline).length > 1;
    const p = prices[i];
    return same && p !== null ? `${reports[i].headline} za ${formatPln(p)}` : reports[i].headline;
  };
  const scored = reports
    .map((r, i) => ({ i, v: r.scores.deal.value }))
    .filter((x): x is { i: number; v: number } => x.v !== null)
    .sort((a, b) => b.v - a.v);

  const notes: string[] = [];
  const pick = (get: (r: Report, i: number) => number | null, low: boolean, text: (i: number, v: number) => string) => {
    const xs = reports.map((r, i) => ({ i, v: get(r, i) })).filter((x): x is { i: number; v: number } => x.v !== null);
    if (xs.length < 2) return;
    xs.sort((a, b) => (low ? a.v - b.v : b.v - a.v));
    if (xs[0].v !== xs[1].v) notes.push(text(xs[0].i, xs[0].v));
  };
  pick((_, i) => prices[i], true, (i, v) => `Najniższa cena: ${reports[i].headline}, ${formatPln(v)}.`);
  pick((r) => r.scores.risk.value, true, (i, v) => `Najmniejsze ryzyko: ${label(i)} (${v}/100).`);
  pick((r) => r.scores.condition.value, false, (i, v) => `Najlepszy deklarowany stan: ${label(i)} (${v}/100).`);
  const low = reports.flatMap((r, i) => ((r.scores.confidence.value ?? 0) < 50 ? [label(i)] : []));
  if (low.length) notes.push(`Ostrożnie z wnioskami: niski Confidence Score ma ${low.join(" oraz ")}.`);
  const partial = reports.flatMap((r, i) => (r.partial && r.scores.deal.value !== null ? [label(i)] : []));
  if (partial.length) notes.push(`Ocena częściowa, bez porównania cen: ${partial.join(", ")}.`);

  if (scored.length < 2)
    return { winner: null, verdict: "Za mało ocenionych ofert, żeby wskazać korzystniejszą. Uzupełnij dane i uruchom analizę ponownie.", notes };

  const [a, b] = scored;
  if (a.v - b.v < 5)
    return {
      winner: null,
      verdict: `${label(a.i)} i ${label(b.i)} wypadają bardzo podobnie (${a.v} i ${b.v} punktów). Różnica mieści się w granicach błędu, więc zdecyduj według tego, co jest dla Ciebie ważniejsze: cena, stan czy ryzyko.`,
      notes,
    };
  const r = reports[a.i];
  const o = reports[b.i];
  const why: string[] = [];
  const gain = (k: "price" | "condition" | "completeness", text: string) => {
    if ((r.scores[k].value ?? 0) - (o.scores[k].value ?? 0) >= 8 && r.scores[k].value !== null && o.scores[k].value !== null) why.push(text);
  };
  gain("price", "korzystniejsza cena względem rynku");
  gain("condition", "lepszy deklarowany stan");
  if ((o.scores.risk.value ?? 0) - (r.scores.risk.value ?? 0) >= 8) why.push("mniejsze ryzyko");
  gain("completeness", "pełniejsze ogłoszenie");
  return {
    winner: a.i,
    verdict: `Najkorzystniej wypada ${label(a.i)}: ${a.v} punktów wobec ${b.v}.${why.length ? ` Decydują: ${why.join(", ")}.` : ""} Wynik nie uwzględnia Twoich preferencji, na przykład rozmiaru telefonu czy systemu.`,
    notes,
  };
}
