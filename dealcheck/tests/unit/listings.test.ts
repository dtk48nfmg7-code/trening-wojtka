import { describe, expect, it } from "vitest";
import { computeStats } from "@/core/market";
import { fillFromText, looksLikeAccessory, parseListingText } from "@/core/parser";
import { detectRisks } from "@/core/risks";
import { listingSchema, type MarketObservation } from "@/core/types";

/** Zdania pisane tak, jak w ogłoszeniach. Każdy błąd odczytu znaleziony w praktyce dopisz tutaj. */
const risks = (description: string) => detectRisks(fillFromText(listingSchema.parse({ description })), null).map((r) => r.id);

describe("przeczenia", () => {
  it.each<[string, Record<string, unknown>]>([
    ["bez blokady iCloud, paragon", { accountUnlocked: true, hasProof: true }],
    ["bez rys, ekran wymieniony", { repaired: true }],
    ["brak pudełka, ładowarka w zestawie", { hasBox: false, hasCharger: true }],
    ["brak pudełka, ładowarki", { hasBox: false, hasCharger: false }],
    ["bez pudełka i ładowarki, mam paragon", { hasBox: false, hasCharger: false, hasProof: true }],
    ["nie posiadam pudełka ani ładowarki", { hasBox: false, hasCharger: false }],
    ["bez pudełka ale z ładowarką", { hasBox: false, hasCharger: true }],
    ["bez pudełka mam ładowarkę", { hasBox: false, hasCharger: true }],
    ["bez simlocka, gwarancja do 2027", { simUnlocked: true, hasWarranty: true }],
    ["nie wysyłam, odbiór osobisty", { pickupPossible: true }],
    ["Brak rys\nPudełko\nŁadowarka", { hasBox: true, hasCharger: true }],
    ["bez rys - paragon jest", { hasProof: true }],
    ["Pudełko: tak, ładowarka: brak", { hasBox: true, hasCharger: false }],
    ["Gwarancja - nie", { hasWarranty: false }],
    ["pudełka brak, ładowarki też nie", { hasBox: false, hasCharger: false }],
    ["Telefon nigdy nie był naprawiany, zalany", { repaired: false }],
    ["Telefon nie jest zablokowany, bez śladów, ekran wymieniony na oryginał", { accountUnlocked: true, repaired: true }],
    ["nieotwierany, nienaprawiany", { repaired: false }],
    ["brak rys, zablokowany na icloud", { accountUnlocked: false }],
    ["wylogowany z iCloud", { accountUnlocked: true }],
    ["telefon nie jest wylogowany z icloud", { accountUnlocked: false }],
    ["nie posiada pudełka, paragonu oraz gwarancji, zablokowany na konto google", { hasBox: false, hasProof: false, hasWarranty: false, accountUnlocked: false }],
    ["Nie mogę zdjąć blokady iCloud", { accountUnlocked: false }],
    ["Blokada iCloud zdjęta", { accountUnlocked: true }],
    ["Zdjęta blokada simlock", { simUnlocked: true }],
    ["simlock zdjęty", { simUnlocked: true }],
    ["ładowarki nie ma w zestawie, pudełko jest", { hasBox: true, hasCharger: false }],
    ["po wymianie baterii na nową", { repaired: true }],
    ["nie sprzedaję bez pudełka", { hasBox: true }],
  ])("%s", (text, want) => expect(parseListingText(text)).toMatchObject(want));

  it("trudna do zdjęcia blokada nigdy nie wygląda na jej brak", () => {
    for (const t of ["Blokada icloud nie zdjęta", "nie ma możliwości zdjęcia blokady icloud", "Nie zdjęta blokada iCloud", "icloud zablokowany"]) expect(parseListingText(t).accountUnlocked, t).toBe(false);
  });
  it.each([
    ["nie wiem czy jest gwarancja", "hasWarranty"],
    ["nie pamiętam czy był naprawiany", "repaired"],
    ["bez kontaktu po 20", "accountUnlocked"],
    ["bez blokady simlock", "accountUnlocked"],
  ])("nie zgaduje: %s", (text, key) => expect(parseListingText(text)).not.toHaveProperty(key));
});

describe("ostrzeżenia nie znikają przez wcześniejsze „bez”", () => {
  it.each([
    ["brak rys, zablokowany na icloud", "account-lock"],
    ["Stan idealny, bez rys i zablokowany na iCloud", "account-lock"],
    ["nie pamiętam hasła do icloud", "account-lock"],
    ["nie mogę się wylogować z konta", "account-lock"],
    ["Nie mogę zdjąć blokady iCloud", "account-lock"],
    ["Nie zdjęta blokada iCloud", "account-lock"],
    ["Blokada icloud nie zdjęta", "account-lock"],
    ["Brak możliwości wylogowania z iCloud", "account-lock"],
    ["nie ma możliwości zdjęcia blokady icloud", "account-lock"],
    ["icloud zablokowany", "account-lock"],
    ["bez zbędnych pytań, przelew z góry", "prepayment"],
    ["nie odpisuję na sms, przedpłata", "prepayment"],
    ["nie wysyłam bez zaliczki", "prepayment"],
    ["bez rys, zalany", "moisture"],
    ["bez rys, pęknięty tył", "defect"],
    ["bez ładowarki, nie działa głośnik", "defect"],
  ])("%s", (text, id) => expect(risks(text)).toContain(id));

  it.each([
    "bez blokady iCloud i bez simlocka",
    "Blokada iCloud: brak",
    "Blokada iCloud zdjęta",
    "nie interesuje mnie zaliczka",
    "nie biorę zaliczek, przedpłat",
    "nigdy nie zalany",
    "zaliczki nie biorę",
    "działa bez zarzutu, zalany nie był",
    "Bez rys, pęknięć, usterek",
    "nie posiada żadnych usterek ani pęknięć",
    "Nie naprawiany bez blokady icloud",
  ])("bez fałszywego alarmu: %s", (text) => expect(risks(text)).toEqual([]));
});

describe("skróty i zapisy potoczne", () => {
  it.each<[string, Record<string, unknown>]>([
    ["bateria 86 procent", { batteryHealth: 86 }],
    ["bateria: 86", { batteryHealth: 86 }],
    ["kondycja baterii 91", { batteryHealth: 91 }],
    ["Cena 1500", { price: 1500, currency: "PLN" }],
    ["cena: 2 900, odbiór osobisty", { price: 2900 }],
    ["1400 złotych", { price: 1400 }],
    ["iPhone 14 Pro 128 Deep purple", { modelId: "iphone-14-pro", storageGb: 128 }],
    ["iphone 13 256", { storageGb: 256 }],
    ["128 pamięci", { storageGb: 128 }],
    ["pęknięty tył, reszta sprawna", { condition: "damaged" }],
    ["ekran pęknięty", { condition: "damaged" }],
    ["fabrycznie zaplombowany", { condition: "new" }],
    ["bez śladów użytkowania", { condition: "like_new" }],
    ["telefon używany, sprawny", { isUsed: true }],
  ])("%s", (text, want) => expect(parseListingText(text)).toMatchObject(want));

  it.each([
    ["Bateria 5000 mAh", "batteryHealth"],
    ["bateria trzyma 2 dni", "batteryHealth"],
    ["cena nowego 3999", "price"],
    ["cena do negocjacji", "price"],
    ["Cena 500 EUR", "x"],
    ["telefon używany", "condition"],
    ["iPhone 13 za 512 zł", "storageGb"],
  ])("nie zgaduje: %s", (text, key) => expect(parseListingText(text)).not.toHaveProperty(key));
  it("waluta obca zostaje obca", () => expect(parseListingText("Cena 500 EUR")).toMatchObject({ price: 500, currency: "EUR" }));
});

describe("akcesoria", () => {
  it.each(["Etui iPhone 15 Pro", "Szkło hartowane do iPhone 13", "Sprzedam wyświetlacz Samsung Galaxy S23", "Oryginalne pudełko iPhone 14", "Bateria do iPhone 11"])("%s", (t) => expect(looksLikeAccessory(t)).toBe(true));
  it.each(["iPhone 13 + etui", "iPhone 13 128 GB, bateria 89%, pudełko", "Telefon z etui iPhone 13", "Etui i iPhone 13", "Nowa bateria, iPhone 12", "Sprzedam iPhone 13", "Bateria 90% iPhone 12", "Ekran idealny iPhone 13 Pro"])("to telefon: %s", (t) => expect(looksLikeAccessory(t)).toBe(false));
});

it("„używany” bez stanu porównuje tylko z używanymi", () => {
  const obs = (price: number, condition: MarketObservation["condition"]): MarketObservation => ({ price, title: `${price}`, url: null, source: "t", sourceId: "user", observedAt: "2027-01-01T00:00:00Z", condition, storageGb: null });
  const all = [obs(1000, "good"), obs(1100, "good"), obs(1200, null), obs(1500, "new")];
  const s = computeStats({ storageGb: null, condition: null, isUsed: true, url: null }, 1000, all, new Date("2027-01-02"));
  expect(s?.max).toBe(1200);
});
