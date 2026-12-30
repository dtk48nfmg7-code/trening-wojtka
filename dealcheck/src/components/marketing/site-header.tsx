"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ButtonLink } from "@/components/ui/glass";
import { GlideNav } from "@/components/ui/glide-nav";
import { Logo } from "@/components/ui/logo";

const ITEMS = [
  { href: "/#jak-dziala", label: "Jak działa" },
  { href: "/demo", label: "Przykładowe raporty" },
  { href: "/metodologia", label: "Metodologia" },
];

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 pt-3 sm:pt-5">
      <div className="shell">
        <div className="glass pointer-events-auto flex items-center justify-between gap-3 rounded-full py-1.5 pr-1.5 pl-4 sm:pl-5">
          <Link href="/" aria-label="DealCheck, strona główna" className="flex rounded-full"><Logo /></Link>
          <GlideNav label="Strona" items={ITEMS} current={ITEMS.find((i) => path.startsWith(i.href))?.href ?? null} className="hidden md:flex" itemClass="px-4 h-10 text-[0.95rem]" />
          <div className="flex items-center gap-1">
            {signedIn ? (
              <ButtonLink href="/app" className="min-h-10 px-4">Panel</ButtonLink>
            ) : (
              <>
                <ButtonLink href="/logowanie" variant="quiet" className="min-h-10 px-3.5">Zaloguj się</ButtonLink>
                <ButtonLink href="/rejestracja" className="min-h-10 px-4 max-[430px]:hidden">Załóż konto</ButtonLink>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
