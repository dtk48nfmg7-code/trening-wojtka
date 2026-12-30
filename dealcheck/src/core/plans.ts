/** Pakiety i limity. Ceny robocze: zmiana w tym pliku zmienia cały interfejs. */
export const FREE_ANALYSES = 1;
/** Poprawki tej samej oferty są bezpłatne przez 72 godziny, najwyżej 5 razy. */
export const REVISION_WINDOW_H = 72;
export const REVISION_LIMIT = 5;

export interface Plan {
  id: "start" | "smart" | "premium";
  name: string;
  priceGr: number;
  analyses: number;
  recurring: boolean;
  description: string;
}

export const PLANS: Plan[] = [
  { id: "start", name: "Start", priceGr: 699, analyses: 1, recurring: false, description: "Jedna oferta, którą chcesz sprawdzić przed zakupem." },
  { id: "smart", name: "Smart", priceGr: 1999, analyses: 5, recurring: false, description: "Kilka ofert do porównania, zanim wybierzesz telefon." },
  { id: "premium", name: "Premium", priceGr: 2999, analyses: 15, recurring: true, description: "Dla osób, które kupują i sprawdzają regularnie." },
];
export const formatGr = (gr: number) => `${(gr / 100).toFixed(2).replace(".", ",")}\u00a0zł`;
