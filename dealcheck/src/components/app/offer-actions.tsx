"use client";
import { Eye, RotateCw, Scale, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/glass";
import { call, messageOf } from "@/lib/client";
import { cx } from "@/lib/cx";
import { ConfirmButton } from "./confirm-button";

interface Offer { analysisId: string; offerId: string; title: string; favorite: boolean; watched: boolean }

/** Zmienia stan od razu, a przy błędzie wraca do poprzedniego. */
function useFlag(offerId: string, key: "favorite" | "watched", initial: boolean, onError: (m: string | null) => void) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const toggle = async () => {
    setOn(!on);
    onError(null);
    try {
      await call(`/api/offers/${offerId}`, "PATCH", { [key]: !on });
      router.refresh();
    } catch (e) {
      setOn(on);
      onError(messageOf(e));
    }
  };
  return [on, toggle] as const;
}

export function FavoriteButton({ offerId, favorite, title }: { offerId: string; favorite: boolean; title: string }) {
  const [error, setError] = useState<string | null>(null);
  const [on, toggle] = useFlag(offerId, "favorite", favorite, setError);
  return (
    <button type="button" aria-pressed={on} aria-label={`Ulubiona: ${title}`} title={error ?? undefined} onClick={() => void toggle()} className="grid size-11 shrink-0 place-items-center rounded-full text-mute transition-colors hover:bg-white/8 hover:text-ink">
      <Star className={cx("size-5 transition-transform duration-300 ease-glide", on && "scale-110 fill-ink text-ink")} strokeWidth={1.8} aria-hidden />
    </button>
  );
}

export function DeleteAnalysis({ analysisId, title, to, compact }: { analysisId: string; title: string; to?: string; compact?: boolean }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label={compact ? `Usuń analizę: ${title}` : "Usuń"}
      compact={compact}
      icon={<Trash2 className="size-[1.1rem]" strokeWidth={1.8} aria-hidden />}
      title={`Usunąć analizę „${title}”?`}
      body="Znikną raport, dołączone zdjęcia i rozmowa z asystentem. Wykorzystana analiza nie wróci do puli."
      confirm="Usuń analizę"
      onConfirm={async () => {
        await call(`/api/analyses/${analysisId}`, "DELETE");
        if (to) router.replace(to);
        router.refresh();
      }}
    />
  );
}

export function OfferActions(o: Offer) {
  const [error, setError] = useState<string | null>(null);
  const [fav, toggleFav] = useFlag(o.offerId, "favorite", o.favorite, setError);
  const [watched, toggleWatched] = useFlag(o.offerId, "watched", o.watched, setError);
  const icon = "size-[1.1rem] transition-transform duration-300 ease-glide";
  return (
    <div>
      <div className="-ml-1 flex flex-wrap gap-2">
        <Button variant="glass" aria-pressed={fav} onClick={() => void toggleFav()}><Star className={cx(icon, fav && "scale-110 fill-ink")} strokeWidth={1.8} aria-hidden />{fav ? "Ulubiona" : "Dodaj do ulubionych"}</Button>
        <Button variant="glass" aria-pressed={watched} onClick={() => void toggleWatched()}><Eye className={cx(icon, watched && "scale-110")} strokeWidth={watched ? 2.4 : 1.8} aria-hidden />{watched ? "Obserwujesz" : "Obserwuj"}</Button>
        <ButtonLink variant="quiet" href={`/analiza?oferta=${o.analysisId}`}><RotateCw className={icon} strokeWidth={1.8} aria-hidden />Popraw i analizuj ponownie</ButtonLink>
        <ButtonLink variant="quiet" href={`/app/porownywarka?o=${o.analysisId}`}><Scale className={icon} strokeWidth={1.8} aria-hidden />Porównaj</ButtonLink>
        <DeleteAnalysis analysisId={o.analysisId} title={o.title} to="/app/analizy" />
      </div>
      {error && <p role="alert" className="mt-2 text-[0.95rem] text-[#e6a79e]">{error}</p>}
    </div>
  );
}
