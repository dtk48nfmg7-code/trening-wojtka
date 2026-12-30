import { CATALOG_VERSION, findDevice, formatStorage } from "./catalog";
import { detectRisks } from "./risks";
import {
  completenessItems,
  completenessScore,
  conditionScore,
  confidenceScore,
  dealScore,
  describeProduct,
  ENGINE_VERSION,
  priceScore,
  riskScore,
} from "./scoring";
import { formatPct, formatPln } from "./text";
import { CONDITION_LABEL, type Listing, type MarketResult, type Report, type RiskSignal, type SpecRow } from "./types";

export interface AnalyzeContext {
  market: MarketResult;
  /** Cena przeliczona na złote; null, gdy nie znamy ceny lub kursu. */
  pricePln: number | null;
  now?: Date;
  demo?: boolean;
}

/** Czysta funkcja: te same dane zawsze dają ten sam raport. */
export function analyze(listing: Listing, ctx: AnalyzeContext): Report {
  const stats = ctx.market.stats;
  const risks = detectRisks(listing, stats);
  const items = completenessItems(listing);
  const base = {
    price: priceScore(ctx.pricePln, stats),
    completeness: completenessScore(listing, items),
    condition: conditionScore(listing, risks),
    risk: riskScore(listing, risks),
    confidence: confidenceScore(listing, stats),
  };
  const { score: deal, partial } = dealScore(base, risks);
  const scores = { deal, ...base };
  const name = describeProduct(listing);
  const { pros, cons } = prosAndCons(listing, scores, risks);
  const questions = buildQuestions(listing, risks);

  return {
    engineVersion: ENGINE_VERSION,
    createdAt: (ctx.now ?? new Date()).toISOString(),
    demo: ctx.demo ?? false,
    headline: name,
    summary: buildSummary(name, listing, scores, ctx, risks),
    recommendation: recommend(scores, risks, partial, questions.length),
    scores,
    partial,
    listing,
    product: buildProduct(listing, name),
    market: ctx.market,
    completeness: items,
    risks,
    pros,
    cons,
    questions,
  };
}

function buildSummary(name: string, l: Listing, s: Report["scores"], ctx: AnalyzeContext, risks: RiskSignal[]): string {
  const parts: string[] = [];
  const st = ctx.market.stats;
  parts.push(ctx.pricePln !== null ? `${name} za ${formatPln(ctx.pricePln)}.` : `${name}, cena nieznana.`);
  if (st && st.deltaPct !== null) {
    parts.push(
      Math.abs(st.deltaPct) < 0.02
        ? `Cena jest zbliżona do mediany podobnych ofert (${formatPln(st.median)}).`
        : `To ${formatPct(st.deltaPct)} ${st.deltaPct < 0 ? "poniżej" : "powyżej"} mediany podobnych ofert (${formatPln(st.median)}).`,
    );
  } else parts.push("Nie mamy dość porównywalnych ofert, żeby ocenić cenę.");
  if (l.condition) parts.push(`Deklarowany stan: ${CONDITION_LABEL[l.condition].toLowerCase()}${l.batteryHealth ? `, bateria ${l.batteryHealth}%` : ""}.`);
  if (risks[0]) parts.push(`Najważniejsze zastrzeżenie: ${risks[0].title.toLowerCase()}.`);
  else if (s.risk.value !== null) parts.push("W treści nie ma sygnałów ostrzegawczych.");
  return parts.join(" ");
}

function recommend(s: Report["scores"], risks: RiskSignal[], partial: boolean, questions: number): Report["recommendation"] {
  const band = s.deal.band;
  const inspect = "Sprawdź telefon na żywo: ekran, aparaty, głośniki, ładowanie i wylogowanie z konta.";
  const pay = "Zapłać dopiero po sprawdzeniu albo przez system płatności portalu z ochroną kupującego.";
  if (risks.some((r) => r.severity === "critical"))
    return {
      band: "red",
      title: "Wstrzymaj się z zakupem",
      body: `Wykryliśmy sygnał, który może oznaczać utratę pieniędzy: ${risks[0].title.toLowerCase()}. Wróć do tej oferty tylko wtedy, gdy sprzedawca wiarygodnie go wyjaśni.`,
      steps: ["Nie wysyłaj pieniędzy przed wyjaśnieniem wątpliwości.", "Poproś o dowód zakupu i numer IMEI.", "Porównaj inne oferty tego modelu."],
    };
  if (band === "green")
    return {
      band,
      title: "Warto się zainteresować",
      body: "Cena, stan i treść ogłoszenia wypadają dobrze na tle zebranych danych. Ocena opiera się na deklaracjach sprzedawcy, więc nadal trzeba je potwierdzić.",
      steps: [inspect, "Porównaj IMEI z telefonu (*#06#) z dowodem zakupu.", pay],
    };
  if (band === "yellow")
    return {
      band,
      title: partial ? "Uzupełnij dane przed decyzją" : "Dopytaj, zanim zdecydujesz",
      body: partial
        ? "Bez porównania cen nie powiemy, czy to dobra okazja. Dodaj co najmniej trzy podobne oferty, a ocena będzie pełna."
        : "Oferta ma mocne strony, ale kilka kwestii wymaga wyjaśnienia, zanim zapłacisz.",
      steps: [questions ? "Zadaj sprzedawcy pytania z tego raportu." : "Poproś o aktualne zdjęcia telefonu.", inspect, pay],
    };
  if (band === "red")
    return {
      band,
      title: "Ta oferta wypada słabo",
      body: "Na podstawie zebranych danych cena, stan lub ryzyko przemawiają przeciwko zakupowi.",
      steps: ["Poszukaj innych ofert tego modelu.", "Jeśli nadal Ci zależy, negocjuj cenę z uwzględnieniem wad.", pay],
    };
  return {
    band: "gray",
    title: "Za mało danych na rekomendację",
    body: "Nie chcemy zgadywać. Uzupełnij treść ogłoszenia, cenę i stan, a potem uruchom analizę ponownie.",
    steps: ["Wklej pełny opis ogłoszenia.", "Podaj cenę, model i pamięć.", "Dodaj trzy podobne oferty do porównania."],
  };
}

const yesNo = (v: boolean, yes: string, no: string) => (v ? yes : no);

function buildProduct(l: Listing, name: string): Report["product"] {
  const d = findDevice(l.modelId);
  const specs: SpecRow[] = [];
  const own = (label: string, value: string | null | false) => value && specs.push({ label, value, origin: "listing" });
  own("Pamięć", l.storageGb !== null && formatStorage(l.storageGb));
  own("Kolor", l.color);
  own("Stan", l.condition && CONDITION_LABEL[l.condition]);
  own("Kondycja baterii", l.batteryHealth !== null && `${l.batteryHealth}%`);
  own("Pudełko", l.hasBox !== null && yesNo(l.hasBox, "W zestawie", "Brak"));
  own("Ładowarka", l.hasCharger !== null && yesNo(l.hasCharger, "W zestawie", "Brak"));
  own("Dowód zakupu", l.hasProof !== null && yesNo(l.hasProof, "Deklarowany", "Brak"));
  own("Gwarancja", l.hasWarranty !== null && yesNo(l.hasWarranty, "Deklarowana", "Brak"));
  own("Blokada konta", l.accountUnlocked !== null && yesNo(l.accountUnlocked, "Sprzedawca deklaruje brak", "Możliwa"));
  own("SIM-lock", l.simUnlocked !== null && yesNo(l.simUnlocked, "Brak", "Jest"));
  own("Naprawy", l.repaired !== null && yesNo(l.repaired, "Tak", "Sprzedawca deklaruje brak"));
  if (d) {
    const cat = (label: string, value: string) => specs.push({ label, value, origin: "catalog" });
    cat("Premiera", String(d.year));
    cat("Ekran", `${String(d.display).replace(".", ",")}″`);
    cat("Procesor", d.chip);
    cat("RAM", d.ram);
    if (d.batteryMah) cat("Bateria", `${d.batteryMah} mAh`);
    cat("Złącze", d.port);
    cat("Dostępne wersje", d.storage.map(formatStorage).join(", "));
  }
  const notes = d
    ? [`Dane katalogowe: katalog DealCheck ${CATALOG_VERSION} (wersja beta). Przed zakupem porównaj je ze specyfikacją producenta.`]
    : ["Tego modelu nie ma jeszcze w katalogu DealCheck, więc pokazujemy tylko dane z ogłoszenia."];
  if (d?.port === "Lightning") notes.push("Ten model ładuje się przez Lightning. Kable USB-C nie pasują do gniazda telefonu.");
  if (d && !d.fiveG) notes.push("Ten model nie obsługuje sieci 5G.");
  return { name, recognized: d !== null, specs, notes };
}

function prosAndCons(l: Listing, s: Report["scores"], risks: RiskSignal[]) {
  const pros: string[] = [];
  const cons: string[] = [];
  if (s.price.band === "green") pros.push(s.price.summary);
  if (s.price.band === "red") cons.push(s.price.summary);
  if (l.condition === "new" || l.condition === "like_new") pros.push(`Deklarowany stan: ${CONDITION_LABEL[l.condition].toLowerCase()}.`);
  if (l.condition === "fair") cons.push("Widoczne ślady użytkowania.");
  if (l.condition === "damaged") cons.push("Telefon jest uszkodzony.");
  if (l.batteryHealth !== null) (l.batteryHealth >= 88 ? pros : l.batteryHealth < 85 ? cons : []).push(`Kondycja baterii: ${l.batteryHealth}%.`);
  if (l.hasProof) pros.push("Sprzedawca deklaruje dowód zakupu.");
  if (l.hasProof === false) cons.push("Brak dowodu zakupu.");
  if (l.hasWarranty) pros.push("Telefon ma być objęty gwarancją.");
  if (l.hasBox) pros.push("Oryginalne pudełko w zestawie.");
  if (l.hasBox === false && l.hasCharger === false) cons.push("Sam telefon, bez akcesoriów.");
  if (l.pickupPossible) pros.push("Możliwy odbiór osobisty.");
  if (l.pickupPossible === false) cons.push("Tylko wysyłka, bez możliwości sprawdzenia przed zakupem.");
  if (l.accountUnlocked) pros.push("Sprzedawca deklaruje brak blokady konta.");
  if (l.simUnlocked === false) cons.push("Telefon ma SIM-lock.");
  if (l.repaired) cons.push("Telefon był naprawiany.");
  for (const r of risks) if (r.severity !== "low") cons.push(`${r.title}.`);
  return { pros, cons };
}

function buildQuestions(l: Listing, risks: RiskSignal[]): Report["questions"] {
  const q: Report["questions"] = [];
  const has = (id: string) => risks.some((r) => r.id === id);
  const apple = findDevice(l.modelId)?.brand === "Apple";
  const account = apple ? "iCloud" : "konta Google";
  if (l.accountUnlocked !== true)
    q.push({ text: `Czy telefon jest wylogowany z ${account} i czy mogę to sprawdzić przed zapłatą?`, why: "Blokada konta uniemożliwia normalne używanie telefonu." });
  if (l.batteryHealth === null && l.condition !== "new")
    q.push({ text: "Jaka jest kondycja baterii? Poproszę zrzut ekranu z ustawień.", why: "Zużyta bateria to dodatkowy koszt wymiany." });
  if (l.repaired === null) q.push({ text: "Czy telefon był otwierany lub naprawiany? Jeśli tak, co wymieniono i gdzie?", why: "Naprawy wpływają na wartość, szczelność i sprawność czujników." });
  if (l.repaired) q.push({ text: "Jakie części wymieniono i czy masz potwierdzenie z serwisu?", why: "Oryginalne części i faktura z serwisu zmniejszają ryzyko." });
  if (l.hasProof === null) q.push({ text: "Czy masz paragon lub fakturę z numerem IMEI?", why: "Dowód zakupu potwierdza pochodzenie i pomaga zdjąć blokadę konta." });
  if (l.imeiShown !== true) q.push({ text: "Czy podasz numer IMEI do sprawdzenia przed zakupem?", why: "Po IMEI można sprawdzić model, gwarancję i zastrzeżenia." });
  if (l.condition === null) q.push({ text: "Jaki jest stan ekranu, ramki i plecków? Czy są pęknięcia lub głębokie rysy?", why: "Ogłoszenie nie określa stanu." });
  if (l.storageGb === null) q.push({ text: "Ile pamięci ma ten egzemplarz?", why: "Wersja pamięci mocno wpływa na cenę." });
  if (has("too-cheap")) q.push({ text: "Skąd tak niska cena?", why: "Oferta jest znacznie tańsza od podobnych." });
  if (has("prepayment")) q.push({ text: "Czy możemy rozliczyć się przy odbiorze lub przez płatność portalu?", why: "Odmowa bezpiecznej płatności to mocny sygnał ostrzegawczy." });
  if (has("defect") || has("biometrics")) q.push({ text: "Co dokładnie nie działa i czy było to diagnozowane w serwisie?", why: "Pozwoli oszacować koszt naprawy." });
  if (l.pickupPossible === null) q.push({ text: "Czy możliwy jest odbiór osobisty i sprawdzenie telefonu?", why: "Oględziny są najskuteczniejszą weryfikacją." });
  return q.slice(0, 8);
}
