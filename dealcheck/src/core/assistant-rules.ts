import { normalize, formatPct, formatPln } from "./text";
import type { Report } from "./types";

/**
 * Odpowiedzi bez modelu językowego. Działają zawsze, cytują wyłącznie dane z raportu
 * i są w interfejsie podpisane jako „odpowiedź z reguł”.
 */
export interface RuleContext {
  report: Report;
  pricePln: number | null;
  /** Poprzednie analizy użytkownika, od najnowszej. */
  previous: { report: Report; pricePln: number | null }[];
}

type Intent = "negotiate" | "watch" | "ask" | "compare" | "worth" | "score" | "price" | "battery";

const INTENTS: [Intent, RegExp][] = [
  ["compare", /(lepsz\w+ (?:od|niz)|poprzedni\w+|porown\w+ (?:z|do) (?:inn|poprzedn|moj)|ktora oferta)/],
  ["negotiate", /(negocj\w+|targow\w+|zbic cen|obniz\w+|ile zaproponowac)/],
  ["ask", /(co zapytac|o co (?:za|do)?pyta\w*|jakie pytan\w+|pytania do sprzedawcy|zapytac sprzedawc\w+)/],
  ["watch", /(uwaza\w+|zagroz\w+|ryzyk\w+|niebezpiecz\w+|podejrzan\w+|oszust\w+|bezpieczn\w+|pulapk\w+)/],
  ["battery", /(bateri\w+|akumulator\w*)/],
  ["score", /(wynik\w*|ocen\w+|punkt\w+|score|dlaczego tyle)/],
  ["price", /(cen\w+|drog\w+|tani\w+|median\w+|rynk\w+)/],
  ["worth", /(warto|kupic|kupowac|polecasz|rekomend\w+|oplaca)/],
];

export const SUGGESTED_QUESTIONS = [
  "Czy warto negocjować cenę?",
  "Na co szczególnie uważać?",
  "Co zapytać sprzedawcę?",
  "Czy ta oferta jest lepsza od poprzedniej?",
  "Jakie są największe zagrożenia?",
];

export function answerFromRules(question: string, ctx: RuleContext): string | null {
  const n = normalize(question);
  const intent = INTENTS.find(([, re]) => re.test(n))?.[0];
  if (!intent) return null;
  const { report: r, pricePln } = ctx;
  const st = r.market.stats;

  switch (intent) {
    case "negotiate": {
      if (pricePln === null) return "Nie znam ceny tej oferty, więc nie mogę ocenić pola do negocjacji. Uzupełnij cenę i uruchom analizę ponownie.";
      const args = r.cons.slice(0, 3);
      const argText = args.length ? `\n\nArgumenty z raportu:\n${args.map((a) => `• ${a}`).join("\n")}` : "\n\nW raporcie nie ma wad, które byłyby mocnym argumentem.";
      if (!st || st.deltaPct === null)
        return `Nie mam porównania cen, więc nie podam kwoty, bo byłaby zmyślona. Dodaj co najmniej trzy podobne oferty, wtedy odniosę cenę do rynku.${argText}`;
      if (st.deltaPct > 0.02)
        return `Tak. Cena ${formatPln(pricePln)} jest o ${formatPct(st.deltaPct)} wyższa od mediany podobnych ofert (${formatPln(st.median)}). Mediana to dobry punkt odniesienia w rozmowie.${argText}`;
      if (st.deltaPct < -0.35) return `Cena jest nietypowo niska (${formatPct(st.deltaPct)} poniżej mediany). Zamiast negocjować, najpierw ustal, skąd ta różnica.`;
      return `Cena jest już ${Math.abs(st.deltaPct) < 0.02 ? "na poziomie mediany" : `o ${formatPct(st.deltaPct)} niższa od mediany`} (${formatPln(st.median)}). Możesz zapytać o drobny rabat, ale dane nie dają mocnego argumentu cenowego.${argText}`;
    }
    case "watch": {
      if (r.scores.risk.value === null) return "Mam za mało treści ogłoszenia, żeby wskazać zagrożenia. Wklej pełny opis i uruchom analizę ponownie.";
      if (!r.risks.length)
        return `W treści nie ma sygnałów ostrzegawczych (Risk Score ${r.scores.risk.value}/100). To nie znaczy, że zakup jest bezpieczny. Przed zapłatą sprawdź:\n• wylogowanie z konta producenta,\n• zgodność IMEI (*#06#) z dowodem zakupu,\n• ekran, aparaty, głośniki i ładowanie.`;
      return `Risk Score: ${r.scores.risk.value}/100. Od najważniejszego:\n${r.risks.map((x) => `• ${x.title}: ${x.detail}${x.quote ? ` Cytat: „${x.quote}”` : ""}`).join("\n")}`;
    }
    case "ask":
      return r.questions.length
        ? `Zapytaj o to, czego nie ma w ogłoszeniu:\n${r.questions.map((q) => `• ${q.text}`).join("\n")}`
        : "Ogłoszenie odpowiada na wszystkie nasze standardowe pytania. Poproś o potwierdzenie najważniejszych deklaracji przy odbiorze.";
    case "compare": {
      const p = ctx.previous[0];
      if (!p) return "Nie masz wcześniejszej analizy, z którą mogę porównać tę ofertę.";
      const a = r.scores.deal.value;
      const b = p.report.scores.deal.value;
      const head = `Porównuję z: ${p.report.headline}${p.pricePln !== null ? ` za ${formatPln(p.pricePln)}` : ""}.`;
      if (a === null || b === null) return `${head} Co najmniej jedna z ofert nie ma DealCheck Score, więc nie wskażę lepszej.`;
      const diff = a - b;
      const verdict = Math.abs(diff) < 5 ? "Obie wypadają podobnie." : diff > 0 ? "Obecna oferta wypada lepiej." : "Poprzednia oferta wypada lepiej.";
      return `${head} ${verdict}\n• DealCheck Score: ${a} wobec ${b}\n• Risk Score (niżej = lepiej): ${r.scores.risk.value ?? "brak"} wobec ${p.report.scores.risk.value ?? "brak"}\n• Confidence Score: ${r.scores.confidence.value ?? "brak"} wobec ${p.report.scores.confidence.value ?? "brak"}`;
    }
    case "battery": {
      const b = r.listing.batteryHealth;
      return b === null
        ? "Ogłoszenie nie podaje kondycji baterii. Poproś sprzedawcę o zrzut ekranu z ustawień."
        : `Sprzedawca podaje kondycję baterii ${b}%. ${b >= 85 ? "To normalne zużycie." : b >= 80 ? "Wymiana może być potrzebna w ciągu roku." : "Taką baterię warto od razu wymienić, więc dolicz ten koszt do ceny."}`;
    }
    case "score":
      return `${r.scores.deal.value === null ? "Ta oferta nie ma DealCheck Score, bo mamy za mało danych." : `DealCheck Score to ${r.scores.deal.value}/100.`}\n${r.scores.deal.reasons.map((x) => `• ${x.text}`).join("\n")}`;
    case "price":
      return r.scores.price.value === null
        ? `${r.scores.price.summary} ${r.scores.price.reasons[0]?.text ?? ""}`
        : `${r.scores.price.summary} Zakres podobnych ofert: od ${formatPln(st!.min)} do ${formatPln(st!.max)}, mediana ${formatPln(st!.median)}.`;
    case "worth":
      return `${r.recommendation.title}. ${r.recommendation.body}\n${r.recommendation.steps.map((x) => `• ${x}`).join("\n")}`;
  }
}
