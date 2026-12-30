import Link from "next/link";
import { BandTag, ScoreScale } from "@/components/ui/band";
import { formatPln } from "@/core/text";
import { formatDay } from "@/lib/dates";
import type { AnalysisRow as Row } from "@/server/services/analyses";
import { DeleteAnalysis, FavoriteButton } from "./offer-actions";

export function AnalysisRow({ row: r, manage = false }: { row: Row; manage?: boolean }) {
  const { deal } = r.report.scores;
  return (
    <li className="flex items-center gap-1 border-b border-line">
      <Link href={`/app/analizy/${r.id}`} className="group grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 rounded-s py-5 md:grid-cols-[1.2fr_1fr_3.6rem]">
        <span className="min-w-0">
          <span className="block truncate text-[1.18rem] font-[560] tracking-[-0.02em] transition-transform duration-300 ease-glide group-hover:translate-x-1">{r.report.headline}</span>
          <span className="block text-[0.95rem] text-mute">{r.pricePln === null ? "Cena nieznana" : formatPln(r.pricePln)} · {formatDay(r.createdAt)}</span>
        </span>
        <span className="max-md:order-3 max-md:col-span-2">
          <BandTag band={deal.band} className="mb-1.5 text-soft">{r.report.recommendation.title}</BandTag>
          <ScoreScale value={deal.value} band={deal.band} label="DealCheck Score" />
        </span>
        <span className="text-right text-[2.1rem] leading-none font-[540] tracking-[-0.045em]">{deal.value ?? <span className="text-mute">?</span>}</span>
      </Link>
      {manage && <span className="flex max-sm:flex-col"><FavoriteButton offerId={r.offerId} favorite={r.favorite} title={r.report.headline} /><DeleteAnalysis compact analysisId={r.id} title={r.report.headline} /></span>}
    </li>
  );
}
