import { findDevice, formatStorage } from "./catalog";
import { findHits, formatPct, normalize } from "./text";
import type { Listing, MarketStats, RiskSignal, Severity } from "./types";

/** Sprzedawca wprost pisze o blokadzie konta albo o tym, że nie umie jej zdjąć. Wspólne dla ryzyka i odczytu danych. */
export const ACCOUNT_LOCK =
  /(zablokowan\w+ (?:na |przez )?(?:icloud\w*|konto|kontem|apple)|blokad\w+ (?:na )?(?:icloud\w*|aktywacji|kont\w+|google|frp|apple)|icloud (?:lock|zablokowan\w+)|(?:brak|nie ma) mozliwosci (?:wylogowani\w+|odblokowani\w+|zdjeci\w+ blokad\w+)|zapomni\w+ (?:hasl\w+|kod\w*)|nie (?:jest |zostal )?wylogowan\w+|nie (?:moge|potrafie|umiem|da|mozna) (?:sie |go )?(?:wylogowac|odblokowac)|nie (?:pamieta\w*|znam) (?:\w+ )?(?:hasl\w+|kod\w*))/;

interface Rule {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  re: RegExp;
  /** Sygnał jest istotny także przy przeczeniu, np. „nie działa Face ID”. */
  ignoreNegation?: boolean;
}

/** Reguły tekstowe. Każda musi mieć zrozumiałe uzasadnienie, bo trafia wprost do raportu. */
const RULES: Rule[] = [
  {
    id: "account-lock",
    severity: "critical",
    title: "Możliwa blokada konta",
    detail: "Telefonu przypisanego do cudzego konta Apple lub Google nie da się normalnie używać, a producent nie zdejmie blokady bez dowodu zakupu.",
    re: ACCOUNT_LOCK,
  },
  {
    id: "blacklist",
    severity: "critical",
    title: "Zastrzeżony numer IMEI",
    detail: "Zastrzeżony telefon może nie logować się do sieci komórkowych i mógł zostać zgłoszony jako utracony.",
    re: /(imei (?:jest )?(?:zastrzezon\w+|zablokowan\w+)|zastrzezon\w+ imei|blacklist\w*|czarn\w+ list\w+)/,
  },
  {
    id: "replica",
    severity: "critical",
    title: "Wzmianka o replice",
    detail: "Opis sugeruje, że to nie jest oryginalne urządzenie.",
    re: /\b(replik\w+|podrobk\w+|kopia 1 ?: ?1|master copy|chinsk\w+ kopi\w+)\b/,
  },
  {
    id: "prepayment",
    severity: "critical",
    title: "Prośba o płatność z góry",
    detail: "Przedpłata poza systemem płatności portalu nie daje ochrony kupującego. To częsty schemat oszustw.",
    re: /(przedplat\w+|platn\w+ z gory|przelew\w* z gory|zaliczk\w+|blik\w* na (?:numer|telefon)|tylko przelew|wylacznie przelew|zadatek)/,
  },
  {
    id: "off-platform",
    severity: "medium",
    title: "Kontakt poza portalem",
    detail: "Przeniesienie rozmowy na zewnętrzny komunikator utrudnia dochodzenie roszczeń i zgłoszenie oszustwa.",
    re: /\b(whats ?app|telegram\w*|viber\w*|signal(?:u|em|a)?|pisz\w* na (?:maila|mail|e-mail))\b/,
  },
  {
    id: "parts-only",
    severity: "high",
    title: "Sprzedawany na części",
    detail: "Taki telefon należy traktować jak niesprawny, a jego naprawa może kosztować więcej, niż wynosi różnica w cenie.",
    re: /(na czesci|nie wlacza sie|nie uruchamia sie|do naprawy)/,
    ignoreNegation: true,
  },
  {
    id: "moisture",
    severity: "high",
    title: "Kontakt z cieczą",
    detail: "Uszkodzenia po zalaniu mogą ujawnić się po tygodniach i zwykle nie są objęte gwarancją.",
    re: /\b(zalan\w+|zalani\w+|wilgoc\w*|po kontakcie z wod\w+)\b/,
  },
  {
    id: "biometrics",
    severity: "high",
    title: "Niesprawna biometria",
    detail: "Face ID i Touch ID są sparowane z płytą główną. Ich naprawa jest trudna lub nieopłacalna.",
    re: /(?:(?:nie ?dziala\w*|niesprawn\w+|uszkodzon\w+|brak) (?:face ?id|touch ?id|czytnik\w*)|(?:face ?id|touch ?id|czytnik\w*(?: \w+)?) (?:nie ?dziala\w*|niesprawn\w+|uszkodzon\w+))/,
    ignoreNegation: true,
  },
  {
    id: "non-original",
    severity: "medium",
    title: "Nieoryginalne części",
    detail: "Zamienniki bywają gorsze (jasność, kolory, True Tone) i obniżają wartość przy odsprzedaży.",
    re: /\b(zamiennik\w*|nieoryginaln\w+)\b/,
  },
  {
    id: "defect",
    severity: "medium",
    title: "Zgłoszona usterka",
    detail: "Sprzedawca wprost opisuje element, który nie działa prawidłowo. Ustal koszt naprawy przed zakupem.",
    re: /(nie ?dziala\w*|uster\w+|wypalon\w+|martw\w+ piksel\w*|plam\w+ na (?:ekranie|wyswietlaczu)|peknie\w+)/,
  },
  {
    id: "pressure",
    severity: "low",
    title: "Presja czasu",
    detail: "Nacisk na szybką decyzję bywa sposobem na pominięcie weryfikacji. Sam w sobie niczego nie dowodzi.",
    re: /(tylko dzis|dzis ostatni dzien|kto pierwszy|ostatnia szansa|musi zniknac)/,
  },
  {
    id: "no-returns",
    severity: "low",
    title: "Wyłączenie zwrotów",
    detail: "Przy sprzedaży prywatnej to częste, ale oznacza, że telefon trzeba dokładnie sprawdzić przed zapłatą.",
    re: /(bez mozliwosci zwrotu|nie przyjmuje zwrotow|zwrotow nie|brak zwrotow|bez zwrotow)/,
    ignoreNegation: true,
  },
];

const ORDER: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };

/** Próg, od którego niska cena przestaje być okazją, a zaczyna być ostrzeżeniem. */
export const SUSPICIOUS_DISCOUNT = -0.35;

export function detectRisks(listing: Listing, stats: MarketStats | null): RiskSignal[] {
  const text = `${listing.title}\n${listing.description}`;
  const n = normalize(text);
  const out: RiskSignal[] = [];

  for (const r of RULES) {
    // „Nie działa” samo jest przeczeniem, więc wcześniejsze „bez” go nie odwraca. „Bez usterek” to nie usterka.
    const real = findHits(text, n, r.re).filter((h) => r.ignoreNegation || !h.negated || h.match.startsWith("nie"));
    if (real.length === 0) continue;
    out.push({ id: r.id, severity: r.severity, title: r.title, detail: r.detail, quote: real[0].quote });
  }

  if (listing.accountUnlocked === false && !out.some((s) => s.id === "account-lock")) {
    const rule = RULES[0];
    out.push({ id: rule.id, severity: rule.severity, title: rule.title, detail: rule.detail });
  }
  // Biometria i zamienniki są bardziej konkretne niż ogólna „usterka”: nie licz tego samego dwa razy.
  if (out.some((s) => ["biometrics", "parts-only"].includes(s.id))) {
    const i = out.findIndex((s) => s.id === "defect");
    if (i >= 0) out.splice(i, 1);
  }

  const device = findDevice(listing.modelId);
  if (device && listing.storageGb && !device.storage.includes(listing.storageGb)) {
    out.push({
      id: "storage-mismatch",
      severity: "medium",
      title: "Pamięć nie pasuje do modelu",
      detail: `${device.name} według katalogu występuje w wersjach ${device.storage.map(formatStorage).join(", ")}. Podano ${formatStorage(listing.storageGb)}. To może być pomyłka w opisie albo inne urządzenie.`,
    });
  }
  if (stats?.deltaPct != null && stats.deltaPct < SUSPICIOUS_DISCOUNT) {
    out.push({
      id: "too-cheap",
      severity: "high",
      title: "Cena wyraźnie odbiega od rynku",
      detail: `Ogłoszenie jest o ${formatPct(stats.deltaPct)} tańsze od mediany podobnych ofert. Tak duża różnica zwykle ma przyczynę: ukrytą wadę, blokadę albo próbę oszustwa.`,
    });
  }
  return out.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}
