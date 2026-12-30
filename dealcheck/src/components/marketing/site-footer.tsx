import Link from "next/link";
import { Logo } from "@/components/ui/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-base">
      <div className="shell flex flex-col gap-6 py-10 text-[0.95rem] text-soft md:flex-row md:items-center md:justify-between">
        <Logo className="text-ink" />
        <nav aria-label="Stopka" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link className="link" href="/demo">Przykładowe raporty</Link>
          <Link className="link" href="/metodologia">Metodologia</Link>
          <Link className="link" href="/analiza">Nowa analiza</Link>
        </nav>
        <p className="max-w-[38ch] text-mute">Wersja beta. Raport pomaga w decyzji, ale nie gwarantuje bezpieczeństwa zakupu.</p>
      </div>
    </footer>
  );
}
