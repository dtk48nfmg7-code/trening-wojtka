/**
 * Katalog smartfonów. Służy do rozpoznania modelu i do wychwycenia niezgodności
 * (np. pamięci, w której dany model nigdy nie był sprzedawany).
 * W raporcie wartości z katalogu są zawsze oznaczone jako katalogowe.
 * Nowa kategoria (laptopy, konsole) = nowy katalog z tym samym kształtem `Device`.
 */
export interface Device {
  id: string;
  brand: string;
  name: string;
  year: number;
  display: number;
  chip: string;
  ram: string;
  storage: number[];
  batteryMah?: number;
  port: "USB-C" | "Lightning";
  fiveG: boolean;
}

export const CATALOG_VERSION = "2026.12";

type Row = [name: string, year: number, display: number, chip: string, ram: string, storage: number[], battery?: number];

const slug = (s: string) =>
  s.toLowerCase().replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const build = (brand: string, rows: Row[]): Device[] =>
  rows.map(([name, year, display, chip, ram, storage, batteryMah]) => ({
    id: slug(name),
    brand,
    name,
    year,
    display,
    chip,
    ram,
    storage,
    batteryMah,
    port: brand === "Apple" && year < 2023 ? "Lightning" : "USB-C",
    fiveG: !(brand === "Apple" && year < 2020),
  }));

const S = [128, 256, 512];
const ST = [128, 256, 512, 1024];
const HT = [256, 512, 1024];

export const DEVICES: Device[] = [
  ...build("Apple", [
    ["iPhone 11", 2019, 6.1, "A13 Bionic", "4 GB", [64, 128, 256]],
    ["iPhone 11 Pro", 2019, 5.8, "A13 Bionic", "4 GB", [64, 256, 512]],
    ["iPhone 11 Pro Max", 2019, 6.5, "A13 Bionic", "4 GB", [64, 256, 512]],
    ["iPhone 12 mini", 2020, 5.4, "A14 Bionic", "4 GB", [64, 128, 256]],
    ["iPhone 12", 2020, 6.1, "A14 Bionic", "4 GB", [64, 128, 256]],
    ["iPhone 12 Pro", 2020, 6.1, "A14 Bionic", "6 GB", S],
    ["iPhone 12 Pro Max", 2020, 6.7, "A14 Bionic", "6 GB", S],
    ["iPhone 13 mini", 2021, 5.4, "A15 Bionic", "4 GB", S],
    ["iPhone 13", 2021, 6.1, "A15 Bionic", "4 GB", S],
    ["iPhone 13 Pro", 2021, 6.1, "A15 Bionic", "6 GB", ST],
    ["iPhone 13 Pro Max", 2021, 6.7, "A15 Bionic", "6 GB", ST],
    ["iPhone SE 2022", 2022, 4.7, "A15 Bionic", "4 GB", [64, 128, 256]],
    ["iPhone 14", 2022, 6.1, "A15 Bionic", "6 GB", S],
    ["iPhone 14 Plus", 2022, 6.7, "A15 Bionic", "6 GB", S],
    ["iPhone 14 Pro", 2022, 6.1, "A16 Bionic", "6 GB", ST],
    ["iPhone 14 Pro Max", 2022, 6.7, "A16 Bionic", "6 GB", ST],
    ["iPhone 15", 2023, 6.1, "A16 Bionic", "6 GB", S],
    ["iPhone 15 Plus", 2023, 6.7, "A16 Bionic", "6 GB", S],
    ["iPhone 15 Pro", 2023, 6.1, "A17 Pro", "8 GB", ST],
    ["iPhone 15 Pro Max", 2023, 6.7, "A17 Pro", "8 GB", HT],
    ["iPhone 16e", 2025, 6.1, "A18", "8 GB", S],
    ["iPhone 16", 2024, 6.1, "A18", "8 GB", S],
    ["iPhone 16 Plus", 2024, 6.7, "A18", "8 GB", S],
    ["iPhone 16 Pro", 2024, 6.3, "A18 Pro", "8 GB", ST],
    ["iPhone 16 Pro Max", 2024, 6.9, "A18 Pro", "8 GB", HT],
    ["iPhone 17", 2025, 6.3, "A19", "8 GB", [256, 512]],
    ["iPhone Air", 2025, 6.5, "A19 Pro", "12 GB", HT],
    ["iPhone 17 Pro", 2025, 6.3, "A19 Pro", "12 GB", HT],
    ["iPhone 17 Pro Max", 2025, 6.9, "A19 Pro", "12 GB", [256, 512, 1024, 2048]],
  ]),
  ...build("Samsung", [
    ["Galaxy S21", 2021, 6.2, "Exynos 2100", "8 GB", [128, 256], 4000],
    ["Galaxy S21+", 2021, 6.7, "Exynos 2100", "8 GB", [128, 256], 4800],
    ["Galaxy S21 Ultra", 2021, 6.8, "Exynos 2100", "12 / 16 GB", S, 5000],
    ["Galaxy S22", 2022, 6.1, "Exynos 2200", "8 GB", [128, 256], 3700],
    ["Galaxy S22+", 2022, 6.6, "Exynos 2200", "8 GB", [128, 256], 4500],
    ["Galaxy S22 Ultra", 2022, 6.8, "Exynos 2200", "8 / 12 GB", ST, 5000],
    ["Galaxy S23", 2023, 6.1, "Snapdragon 8 Gen 2", "8 GB", S, 3900],
    ["Galaxy S23+", 2023, 6.6, "Snapdragon 8 Gen 2", "8 GB", [256, 512], 4700],
    ["Galaxy S23 Ultra", 2023, 6.8, "Snapdragon 8 Gen 2", "8 / 12 GB", HT, 5000],
    ["Galaxy S23 FE", 2023, 6.4, "Exynos 2200", "8 GB", [128, 256], 4500],
    ["Galaxy S24", 2024, 6.2, "Exynos 2400", "8 GB", S, 4000],
    ["Galaxy S24+", 2024, 6.7, "Exynos 2400", "12 GB", [256, 512], 4900],
    ["Galaxy S24 Ultra", 2024, 6.8, "Snapdragon 8 Gen 3", "12 GB", HT, 5000],
    ["Galaxy S24 FE", 2024, 6.7, "Exynos 2400e", "8 GB", S, 4700],
    ["Galaxy S25", 2025, 6.2, "Snapdragon 8 Elite", "12 GB", S, 4000],
    ["Galaxy S25+", 2025, 6.7, "Snapdragon 8 Elite", "12 GB", [256, 512], 4900],
    ["Galaxy S25 Edge", 2025, 6.7, "Snapdragon 8 Elite", "12 GB", [256, 512], 3900],
    ["Galaxy S25 Ultra", 2025, 6.9, "Snapdragon 8 Elite", "12 GB", HT, 5000],
    ["Galaxy A35", 2024, 6.6, "Exynos 1380", "6 / 8 GB", [128, 256], 5000],
    ["Galaxy A54", 2023, 6.4, "Exynos 1380", "6 / 8 GB", [128, 256], 5000],
    ["Galaxy A55", 2024, 6.6, "Exynos 1480", "8 GB", [128, 256], 5000],
    ["Galaxy A56", 2025, 6.7, "Exynos 1580", "8 GB", [128, 256], 5000],
    ["Galaxy Z Flip5", 2023, 6.7, "Snapdragon 8 Gen 2", "8 GB", [256, 512], 3700],
    ["Galaxy Z Flip6", 2024, 6.7, "Snapdragon 8 Gen 3", "12 GB", [256, 512], 4000],
    ["Galaxy Z Fold5", 2023, 7.6, "Snapdragon 8 Gen 2", "12 GB", HT, 4400],
    ["Galaxy Z Fold6", 2024, 7.6, "Snapdragon 8 Gen 3", "12 GB", HT, 4400],
  ]),
  ...build("Google", [
    ["Pixel 6", 2021, 6.4, "Tensor", "8 GB", [128, 256], 4614],
    ["Pixel 6a", 2022, 6.1, "Tensor", "6 GB", [128], 4410],
    ["Pixel 7", 2022, 6.3, "Tensor G2", "8 GB", [128, 256], 4355],
    ["Pixel 7a", 2023, 6.1, "Tensor G2", "8 GB", [128], 4385],
    ["Pixel 7 Pro", 2022, 6.7, "Tensor G2", "12 GB", S, 5000],
    ["Pixel 8", 2023, 6.2, "Tensor G3", "8 GB", [128, 256], 4575],
    ["Pixel 8a", 2024, 6.1, "Tensor G3", "8 GB", [128, 256], 4492],
    ["Pixel 8 Pro", 2023, 6.7, "Tensor G3", "12 GB", ST, 5050],
    ["Pixel 9", 2024, 6.3, "Tensor G4", "12 GB", [128, 256], 4700],
    ["Pixel 9a", 2025, 6.3, "Tensor G4", "8 GB", [128, 256], 5100],
    ["Pixel 9 Pro", 2024, 6.3, "Tensor G4", "16 GB", ST, 4700],
    ["Pixel 9 Pro XL", 2024, 6.8, "Tensor G4", "16 GB", ST, 5060],
  ]),
  ...build("Xiaomi", [
    ["Xiaomi 13", 2023, 6.36, "Snapdragon 8 Gen 2", "8 / 12 GB", S, 4500],
    ["Xiaomi 13T", 2023, 6.67, "Dimensity 8200-Ultra", "8 / 12 GB", [256], 5000],
    ["Xiaomi 13T Pro", 2023, 6.67, "Dimensity 9200+", "12 / 16 GB", HT, 5000],
    ["Xiaomi 14", 2024, 6.36, "Snapdragon 8 Gen 3", "12 GB", [256, 512], 4610],
    ["Xiaomi 14T", 2024, 6.67, "Dimensity 8300-Ultra", "12 GB", [256, 512], 5000],
  ]),
];

const byId = new Map(DEVICES.map((d) => [d.id, d]));
export const findDevice = (id: string | null | undefined) => (id ? (byId.get(id) ?? null) : null);

/** „Galaxy S23+” pasuje do „s23+”, „s23 plus” i „samsung s23plus”. */
function pattern(d: Device): RegExp {
  const words = d.name
    .toLowerCase()
    .replace(/^(iphone|galaxy|pixel|xiaomi) /, "")
    .replace(/\+/g, " plus")
    .split(" ")
    .map((w) => (w === "plus" ? "(?:\\+|plus)" : w.replace(/[()]/g, "\\$&")))
    .map((w) => w.replace(/^(flip|fold)(\d)$/, "$1 ?$2"));
  const lead = d.brand === "Apple" ? "i ?phone ?" : d.brand === "Google" ? "pixel ?" : d.brand === "Xiaomi" ? "(?:xiaomi|mi) ?" : "(?:galaxy |samsung )?";
  const body = d.id === "iphone-se-2022" ? "se (?:\\(?2022\\)?|3)" : words.join(" ?");
  return new RegExp(`(?<![a-z0-9])${lead}${body}(?![a-z0-9])`);
}

const matchers = DEVICES.map((d) => ({ d, re: pattern(d) })).sort((a, b) => b.d.name.length - a.d.name.length);

/** Zwraca najbardziej szczegółowy pasujący model („13 Pro Max” przed „13”). */
export function recognizeDevice(normalized: string): Device | null {
  let best: { d: Device; at: number; len: number } | null = null;
  for (const { d, re } of matchers) {
    const m = re.exec(normalized);
    if (!m) continue;
    if (!best || m.index < best.at || (m.index === best.at && m[0].length > best.len)) {
      best = { d, at: m.index, len: m[0].length };
    }
  }
  return best?.d ?? null;
}

export const formatStorage = (gb: number) => (gb >= 1024 ? `${gb / 1024} TB` : `${gb} GB`);
