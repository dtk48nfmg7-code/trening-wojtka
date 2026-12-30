"use client";
import { DEVICES, findDevice, formatStorage } from "@/core/catalog";
import { CONDITION_LABEL, type Condition, type Listing } from "@/core/types";
import { Segmented } from "@/components/ui/segmented";
import { cx } from "@/lib/cx";

export type Patch = (p: Partial<Listing>, touched?: boolean) => void;
const TRI = [["unknown", "Nie wiem"], ["yes", "Tak"], ["no", "Nie"]] as const;
const TRI_FIELDS = [
  ["accountUnlocked", "Wolny od blokady konta (iCloud, Google)"],
  ["simUnlocked", "Bez SIM-locka"],
  ["repaired", "Naprawiany lub z wymienionymi częściami"],
  ["hasProof", "Dowód zakupu"],
  ["hasWarranty", "Ważna gwarancja"],
  ["hasBox", "Pudełko w zestawie"],
  ["hasCharger", "Ładowarka w zestawie"],
  ["imeiShown", "Sprzedawca podaje IMEI"],
  ["pickupPossible", "Odbiór osobisty możliwy"],
] as const satisfies readonly (readonly [keyof Listing, string])[];
const STORAGE = [64, 128, 256, 512, 1024, 2048];
const BRANDS = [...new Set(DEVICES.map((d) => d.brand))];
const ORIGIN = { parsed: "z opisu", fetched: "ze strony", ai: "ze zdjęcia", user: "" } as const;

/** Liczba z pola tekstowego: „1 490,00” → 1490. Pusty tekst → null, błąd → undefined. */
export function readNumber(raw: string): number | null | undefined {
  const s = raw.replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function Facts({ value: l, patch }: { value: Listing; patch: Patch }) {
  const origin = (k: keyof Listing) => (l.sources[k] ? ORIGIN[l.sources[k]] : "");
  const num = (k: "price" | "batteryHealth" | "photosCount", max: number) => ({
    inputMode: "numeric" as const,
    value: l[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const n = readNumber(e.target.value);
      if (n !== undefined && (n === null || n <= max)) patch({ [k]: n === null ? null : k === "price" ? n : Math.round(n) }, true);
    },
    className: "field",
  });
  const device = findDevice(l.modelId);
  const storages = [...new Set([...(device?.storage ?? STORAGE), ...(l.storageGb ? [l.storageGb] : [])])].sort((a, b) => a - b);

  return (
    <div className="grid gap-6">
      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
        <Field label="Model" note={origin("modelId")}>
          <select className="field" value={l.modelId ?? ""} onChange={(e) => patch({ modelId: e.target.value || null }, true)}>
            <option value="">Inny lub nie wiem</option>
            {BRANDS.map((b) => <optgroup key={b} label={b}>{DEVICES.filter((d) => d.brand === b).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>)}
          </select>
        </Field>
        {l.modelId === null ? (
          <Field label="Nazwa modelu"><input className="field" maxLength={80} value={l.modelText} onChange={(e) => patch({ modelText: e.target.value }, true)} /></Field>
        ) : <div className="hidden sm:block" />}
        <Field label="Cena" note={origin("price")}>
          <span className="grid grid-cols-[1fr_6.4rem] gap-2">
            <input {...num("price", 100_000)} />
            <select aria-label="Waluta" className="field" value={l.currency} onChange={(e) => patch({ currency: e.target.value as Listing["currency"] }, true)}>{["PLN", "EUR", "USD", "CZK", "GBP"].map((c) => <option key={c}>{c}</option>)}</select>
          </span>
        </Field>
        <Field label="Pamięć" note={origin("storageGb")}>
          <select className="field" value={l.storageGb ?? ""} onChange={(e) => patch({ storageGb: e.target.value ? Number(e.target.value) : null }, true)}>
            <option value="">Nie wiem</option>
            {storages.map((s) => <option key={s} value={s}>{formatStorage(s)}</option>)}
          </select>
        </Field>
        <Field label="Stan" note={origin("condition")}>
          <select className="field" value={l.condition ?? ""} onChange={(e) => patch({ condition: (e.target.value || null) as Condition | null }, true)}>
            <option value="">Nie wiem</option>
            {Object.entries(CONDITION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Kondycja baterii w %" note={origin("batteryHealth")}><input {...num("batteryHealth", 100)} /></Field>
        <Field label="Kolor" note={origin("color")}><input className="field" maxLength={40} value={l.color} onChange={(e) => patch({ color: e.target.value }, true)} /></Field>
        <Field label="Liczba zdjęć w ogłoszeniu" note={origin("photosCount")}><input {...num("photosCount", 100)} /></Field>
      </div>
      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
        {TRI_FIELDS.map(([k, label]) => (
          <Segmented key={k} label={label} note={origin(k)} options={TRI} value={l[k] === null ? "unknown" : l[k] ? "yes" : "no"} onChange={(v) => patch({ [k]: v === "unknown" ? null : v === "yes" }, true)} />
        ))}
      </div>
    </div>
  );
}

export function Field({ label, note, children, className }: { label: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cx("grid content-start gap-1.5 text-[0.95rem] text-soft", className)}>
      <span>{label}{note && <span className="ml-2 text-mute">{note}</span>}</span>
      {children}
    </label>
  );
}
