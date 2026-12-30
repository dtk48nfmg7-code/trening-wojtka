import { computeStats } from "./market";
import { fillFromText } from "./parser";
import { analyze } from "./report";
import { listingSchema, type ListingDraft, type MarketObservation, type Report } from "./types";

/**
 * Ogłoszenia i ceny w tym pliku są WYMYŚLONE na potrzeby prezentacji.
 * Każdy raport stąd ma `demo: true`, a interfejs pokazuje przy nim oznaczenie „Dane przykładowe”.
 * Wynik liczy ten sam silnik co prawdziwe analizy.
 */
export interface Demo {
  slug: string;
  teaser: string;
  report: Report;
  pricePln: number;
}

const DATE = "2026-12-01T12:00:00.000Z";

const make = (slug: string, teaser: string, draft: ListingDraft & { price: number }, prices: number[]): Demo => {
  const listing = fillFromText(listingSchema.parse(draft));
  const observations: MarketObservation[] = prices.map((price, i) => ({
    price,
    title: `Przykładowa oferta ${i + 1}`,
    url: null,
    source: "Dane przykładowe",
    sourceId: "demo",
    observedAt: DATE,
    condition: null,
    storageGb: listing.storageGb,
  }));
  const report = analyze(listing, {
    demo: true,
    now: new Date(DATE),
    pricePln: draft.price,
    market: {
      stats: computeStats(listing, draft.price, observations, new Date(DATE)),
      sources: [{ id: "demo", label: "Dane przykładowe", status: "ok", note: "Ceny wymyślone na potrzeby prezentacji." }],
    },
  });
  return { slug, teaser, report, pricePln: draft.price };
};

export const DEMOS: Demo[] = [
  make(
    "iphone-13",
    "Rozsądna cena i pełny opis",
    {
      title: "iPhone 13 128 GB czarny, bateria 89%, pudełko i paragon",
      description:
        "Sprzedam iPhone 13 128 GB w kolorze czarnym. Stan bardzo dobry, na ramce jedna drobna rysa, ekran bez rys. Kondycja baterii 89%. Telefon nigdy nie był naprawiany, bez blokady iCloud i bez simlocka. W zestawie pudełko, bez ładowarki. Mam paragon z numerem IMEI. Możliwy odbiór osobisty i sprawdzenie na miejscu. Cena 1490 zł.",
      price: 1490,
      photosCount: 8,
    },
    [1450, 1550, 1590, 1620, 1650, 1690, 1750, 1800],
  ),
  make(
    "galaxy-s23",
    "Trochę powyżej rynku, braki w opisie",
    {
      title: "Samsung Galaxy S23 256GB",
      description: "Sprzedaję S23, 8/256, kolor zielony. Stan dobry, normalne ślady użytkowania. Wymieniany wyświetlacz w serwisie. Sam telefon. Wysyłka lub odbiór osobisty. Cena 1890 zł.",
      price: 1890,
      photosCount: 3,
    },
    [1600, 1690, 1750, 1790, 1850, 1900, 1990],
  ),
  make(
    "iphone-15-pro",
    "Podejrzanie tanio, płatność z góry",
    {
      title: "iPhone 15 Pro 256GB jak nowy OKAZJA",
      description: "iPhone 15 Pro 256 GB, jak nowy. Pilna sprzedaż, kto pierwszy ten lepszy. Tylko wysyłka, płatność z góry blikiem. Kontakt najlepiej na WhatsApp. Cena 1600 zł.",
      price: 1600,
      photosCount: 2,
    },
    [2990, 3100, 3190, 3250, 3300, 3450],
  ),
];

export const findDemo = (slug: string) => DEMOS.find((d) => d.slug === slug) ?? null;
