"use client";
import { ArrowRight, Check, Link2, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fillFromText, withoutParsed } from "@/core/parser";
import { completenessItems, describeProduct } from "@/core/scoring";
import { formatPln } from "@/core/text";
import { CONDITION_LABEL, type Listing, listingSchema } from "@/core/types";
import { AuthForm } from "@/components/auth/auth-form";
import { Disclosure } from "@/components/ui/disclosure";
import { Button, ButtonLink, Glass } from "@/components/ui/glass";
import { ApiError, call, messageOf } from "@/lib/client";
import { cx } from "@/lib/cx";
import type { Picture } from "@/lib/images";
import { pickUrl } from "@/lib/pick-url";
import { Comparables, emptyRow, readRows, type Row } from "./comparables";
import { Facts, Field, type Patch } from "./facts";
import { MAX_PICTURES, Pictures } from "./pictures";

interface Props {
  signedIn: boolean;
  balance: number | null;
  aiReady: boolean;
  startUrl: string | null;
  /** Ponowna analiza istniejącej oferty. */
  existing: { offerId: string; listing: Listing } | null;
}
type ImportResult = { status: "ok"; listing: Listing; site: string } | { status: "manual"; site: string; reason: string };
type Notice = { kind: "ok" | "manual" | "error"; text: string } | null;

const DRAFT = "dealcheck:szkic";
const blank = (): Listing => listingSchema.parse({});
const toRows = (l: Listing): Row[] => (l.comparables.length ? l.comparables.map((c) => ({ id: crypto.randomUUID(), price: String(c.price), title: c.title, url: c.url ?? "" })) : [emptyRow(), emptyRow(), emptyRow()]);

export function Analyzer({ signedIn, balance, aiReady, startUrl, existing }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<Listing>(() => (existing ? withoutParsed(existing.listing) : blank()));
  const [rows, setRows] = useState<Row[]>([]);
  const [link, setLink] = useState(existing?.listing.url ?? startUrl ?? "");
  const [notice, setNotice] = useState<Notice>(null);
  const [importing, setImporting] = useState(false);
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [reading, setReading] = useState<number | null>(null);
  const [readNote, setReadNote] = useState<string | null>(null);
  const [auth, setAuth] = useState(false);
  const [member, setMember] = useState(signedIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; text: string } | null>(null);
  const authBox = useRef<HTMLDivElement>(null);
  const ready = useRef(false);

  /** To, co zobaczy silnik: dane użytkownika uzupełnione tym, co mówi treść. */
  const view = useMemo(() => fillFromText(draft), [draft]);

  const patch: Patch = useCallback((p, touched) => {
    setDraft((d) => ({ ...d, ...p, sources: touched ? { ...d.sources, ...Object.fromEntries(Object.keys(p).map((k) => [k, "user" as const])) } : d.sources }));
    setError(null);
  }, []);

  const runImport = useCallback(async (raw: string) => {
    const url = pickUrl(raw);
    if (!url) return setNotice({ kind: "error", text: "To nie wygląda na link. Skopiuj pełny adres ogłoszenia." });
    setImporting(true);
    setNotice(null);
    setLink(url);
    setDraft((d) => ({ ...d, url }));
    try {
      const r = await call<ImportResult>("/api/import", "POST", { url });
      if (r.status === "ok") {
        // Tego, co ktoś wpisał ręcznie, import nie nadpisuje.
        setDraft((d) => {
          const kept = Object.fromEntries(Object.entries(d).filter(([k]) => d.sources[k] === "user"));
          const fetched = withoutParsed(r.listing);
          return listingSchema.parse({ ...fetched, ...kept, url, title: d.title || r.listing.title, description: d.description || r.listing.description, sources: { ...fetched.sources, ...Object.fromEntries(Object.entries(d.sources).filter(([, v]) => v === "user")) } });
        });
        setNotice({ kind: "ok", text: `Pobraliśmy ogłoszenie ze strony ${r.site}. Sprawdź dane poniżej i popraw, co trzeba.` });
      } else setNotice({ kind: "manual", text: `${r.reason} Link zapisaliśmy przy ofercie. Wklej treść ogłoszenia albo dodaj zrzuty ekranu.` });
    } catch (e) {
      setNotice({ kind: "error", text: messageOf(e) });
    } finally {
      setImporting(false);
    }
  }, []);

  // Szkic przetrwa odświeżenie karty. Nie trafia na serwer, dopóki nie uruchomisz analizy.
  /* eslint-disable react-hooks/set-state-in-effect -- sessionStorage istnieje tylko w przeglądarce, więc czytamy je po hydracji */
  useEffect(() => {
    if (ready.current) return;
    ready.current = true;
    let restored: Listing | null = null;
    if (!existing) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
        const parsed = saved && listingSchema.safeParse(saved.draft);
        if (parsed?.success && (!startUrl || parsed.data.url === startUrl)) {
          restored = parsed.data;
          setDraft(parsed.data);
          setLink(parsed.data.url ?? "");
          setRows(Array.isArray(saved.rows) && saved.rows.length ? saved.rows : toRows(parsed.data));
        }
      } catch { /* uszkodzony szkic pomijamy */ }
    }
    if (!restored) {
      setRows(toRows(existing?.listing ?? blank()));
      if (startUrl && !existing) void runImport(startUrl);
    }
  }, [existing, startUrl, runImport]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!ready.current || existing || !rows.length) return;
    const save = () => {
      try { sessionStorage.setItem(DRAFT, JSON.stringify({ draft, rows })); } catch { /* brak miejsca: szkic jest tylko wygodą */ }
    };
    const t = setTimeout(save, 400);
    addEventListener("pagehide", save);
    return () => { clearTimeout(t); removeEventListener("pagehide", save); };
  }, [draft, rows, existing]);

  const addScreenshots = async (added: Picture[]) => {
    setPictures((p) => [...p, ...added]);
    setReading(0);
    setReadNote(null);
    try {
      let text = "";
      if (aiReady && member) {
        const r = await call<{ transcript: string; title: string }>("/api/read-images", "POST", { images: added.map(({ mime, base64 }) => ({ mime, base64 })) });
        text = r.transcript;
        if (r.title) setDraft((d) => (d.title ? d : { ...d, title: r.title.slice(0, 200) }));
      } else {
        const { readLocally } = await import("@/lib/ocr");
        text = await readLocally(added.map((p) => p.preview), setReading);
      }
      if (!text.trim()) setReadNote("Nie znaleźliśmy tekstu na zrzucie. Wklej treść ręcznie.");
      else {
        setDraft((d) => ({ ...d, description: [d.description, text].filter(Boolean).join("\n\n").slice(0, 12_000) }));
        setReadNote("Tekst ze zrzutów dopisaliśmy do treści ogłoszenia. Sprawdź go, bo odczyt bywa niedokładny.");
      }
    } catch (e) {
      setReadNote(e instanceof ApiError ? e.message : "Nie udało się odczytać zrzutu. Wklej treść ręcznie.");
    } finally {
      setReading(null);
    }
  };

  const submit = async () => {
    const extra = readRows(rows);
    if (extra.error) return setError({ code: "rows", text: extra.error });
    if (!view.modelId && !view.modelText && !view.title) return setError({ code: "incomplete", text: "Wklej treść ogłoszenia albo wybierz model telefonu." });
    if (view.price === null && view.description.length < 40) return setError({ code: "incomplete", text: "Podaj cenę albo wklej treść ogłoszenia (co najmniej 40 znaków)." });
    if (!member && !auth) {
      setAuth(true);
      setTimeout(() => authBox.current?.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const url = link.trim() ? pickUrl(link) : null;
      const { id } = await call<{ id: string }>("/api/analyses", "POST", {
        listing: { ...draft, url, comparables: extra.ok },
        offerId: existing?.offerId ?? null,
        attachments: pictures.map(({ kind, mime, base64 }) => ({ kind, mime, base64 })),
      });
      if (!existing) sessionStorage.removeItem(DRAFT);
      router.push(`/app/analizy/${id}`);
      router.refresh();
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && e.status === 401) { setMember(false); setAuth(true); }
      setError({ code: e instanceof ApiError ? e.code : "internal", text: messageOf(e) });
    }
  };

  const items = completenessItems(view);
  const known = items.filter((i) => i.present).length;
  const comparableCount = readRows(rows).ok.length;
  const photos = pictures.filter((p) => p.kind === "photo");
  const shots = pictures.filter((p) => p.kind === "screenshot");
  const room = MAX_PICTURES - pictures.length;
  const remove = (id: string) => setPictures((p) => p.filter((x) => x.id !== id));
  const hasProduct = !!(view.modelId || view.modelText || view.title);

  return (
    <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0">
        <form onSubmit={(e) => { e.preventDefault(); void runImport(link); }} noValidate>
          <Field label="Link do ogłoszenia">
            <span className="flex flex-col gap-2 sm:flex-row">
              <span className="relative flex-1">
                <Link2 className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-mute" aria-hidden />
                <input type="url" inputMode="url" autoComplete="off" spellCheck={false} value={link} onChange={(e) => { setLink(e.target.value); setNotice(null); }} className="field min-h-13 pl-12!" />
              </span>
              <Button type="submit" variant="glass" disabled={importing || !link.trim()} className="min-h-13 px-6">{importing ? <><LoaderCircle className="size-4 animate-spin" aria-hidden />Sprawdzam stronę…</> : "Pobierz dane"}</Button>
            </span>
          </Field>
          <div aria-live="polite">{notice && <p className={cx("rise mt-3 max-w-[66ch] text-[0.98rem]", notice.kind === "error" ? "text-[#e6a79e]" : "text-soft")}>{notice.text}</p>}</div>
        </form>

        <div className="mt-9 grid gap-5">
          <Field label="Tytuł ogłoszenia"><input className="field min-h-12" maxLength={200} value={draft.title} onChange={(e) => patch({ title: e.target.value })} /></Field>
          <Field label="Treść ogłoszenia">
            <textarea className="field min-h-48 resize-y leading-relaxed" maxLength={12_000} value={draft.description} onChange={(e) => patch({ description: e.target.value })} placeholder="Wklej cały opis. Im więcej treści, tym dokładniejszy raport." />
          </Field>
          <div className="grid gap-3 md:grid-cols-2">
            <Pictures kind="screenshot" title="Dodaj zrzuty ogłoszenia" hint={aiReady && member ? "Tekst odczyta model AI" : "Tekst odczytamy na Twoim urządzeniu"} items={shots} room={room} onAdd={(p) => void addScreenshots(p)} onRemove={remove} />
            <Pictures kind="photo" title="Dodaj zdjęcia telefonu" hint="Zapiszemy je przy raporcie, bez wpływu na ocenę" items={photos} room={room} onAdd={(p) => setPictures((x) => [...x, ...p])} onRemove={remove} />
          </div>
          <div aria-live="polite">
            {reading !== null && (
              <div className="rise text-[0.98rem] text-soft">
                Odczytuję tekst ze zrzutów{reading > 0 ? `: ${Math.round(reading * 100)}%` : "…"}
                <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full origin-left rounded-full bg-ink transition-transform duration-300" style={{ transform: `scaleX(${Math.max(0.04, reading)})` }} /></span>
              </div>
            )}
            {readNote && <p className="rise text-[0.98rem] text-soft">{readNote}</p>}
          </div>
        </div>

        <div className="mt-9 divide-y divide-line border-y border-line">
          <Disclosure title="Dane telefonu" open={!!existing} aside={<span className="text-[0.98rem] font-[450] tracking-normal text-mute">{known} z {items.length}</span>}>
            <Facts value={view} patch={patch} />
          </Disclosure>
          <Disclosure title="Podobne oferty do porównania ceny" open aside={<span className="text-[0.98rem] font-[450] tracking-normal text-mute">{comparableCount}</span>}>
            <Comparables rows={rows} onChange={(r) => { setRows(r); setError(null); }} />
          </Disclosure>
        </div>
      </div>

      <aside className="lg:sticky lg:top-28" aria-label="Podsumowanie danych">
        <Glass className="p-6">
          <p className="text-[0.95rem] text-soft">Co już wiemy</p>
          <p className="mt-1 text-[1.45rem] leading-tight font-[560] tracking-[-0.025em] break-words">{hasProduct ? describeProduct(view) : <span className="text-mute">Czekamy na dane</span>}</p>
          <p className="mt-1 text-[1.05rem] text-soft">{[view.price !== null && (view.currency === "PLN" ? formatPln(view.price) : `${view.price} ${view.currency}`), view.condition && CONDITION_LABEL[view.condition]].filter(Boolean).join(" · ") || "Cena i stan nieznane"}</p>
          <ul className="mt-5 grid gap-1.5 text-[0.95rem]">
            {items.map((i) => (
              <li key={i.key} className={cx("flex items-center gap-2.5 transition-colors duration-300", i.present ? "text-ink" : "text-mute")}>
                <span className={cx("grid size-4 place-items-center transition-transform duration-300 ease-glide", i.present ? "scale-100" : "scale-75")}>{i.present ? <Check className="size-4 text-good" strokeWidth={2.4} aria-hidden /> : <span className="size-1.5 rounded-full bg-white/25" />}</span>
                {i.label}<span className="sr-only">{i.present ? ": jest" : ": brak"}</span>
              </li>
            ))}
          </ul>
          <Button className="mt-6 min-h-13 w-full" disabled={busy || reading !== null} onClick={() => void submit()}>
            {busy ? <><LoaderCircle className="size-4 animate-spin" aria-hidden />Porównuję ceny i liczę ocenę…</> : <>{existing ? "Analizuj ponownie" : "Analizuj ofertę"}<ArrowRight className="size-4" aria-hidden /></>}
          </Button>
          {error && <p role="alert" className="rise mt-3 text-[0.95rem] text-[#e6a79e]">{error.text}</p>}
          {error?.code === "no_credits" && <ButtonLink href="/app/konto" variant="glass" className="mt-3 w-full">Zobacz pakiety</ButtonLink>}
          <p className="mt-3 text-[0.92rem] text-mute">
            {!member ? "Pierwsza analiza jest darmowa. Wymaga konta, żeby zapisać raport." : existing ? "Poprawki tej samej oferty są bezpłatne przez 72 godziny, najwyżej 5 razy. Później analiza kosztuje jedną z puli." : balance === null ? "Nieudana analiza nie jest naliczana." : balance === 0 ? "Nie masz już dostępnych analiz, a zakup pakietów nie działa jeszcze w wersji beta." : `Dostępne analizy: ${balance}. Nieudana nie jest naliczana.`}
          </p>
        </Glass>
        {auth && !member && (
          <Glass className="rise mt-4 p-6">
            <div ref={authBox}>
              <h2 className="mb-1 text-[1.2rem]">Zapisz raport na koncie</h2>
              <p className="mb-5 text-[0.95rem] text-soft">Wpisane dane zostają. Po zalogowaniu kliknij ponownie „Analizuj ofertę”.</p>
              <AuthForm initial="register" onDone={() => { setMember(true); setAuth(false); setError(null); router.refresh(); }} />
            </div>
          </Glass>
        )}
      </aside>
    </div>
  );
}
