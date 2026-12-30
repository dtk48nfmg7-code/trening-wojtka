"use client";
import { Bot, Eye, Files, LayoutGrid, Plus, Scale, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ButtonLink, Glass } from "@/components/ui/glass";
import { GlideNav } from "@/components/ui/glide-nav";
import { Logo, Mark } from "@/components/ui/logo";
import { cx } from "@/lib/cx";

const NAV = [
  ["/app", "Dashboard", "Start", LayoutGrid],
  ["/app/analizy", "Analizy", "Analizy", Files],
  ["/app/porownywarka", "Porównywarka", "Porównaj", Scale],
  ["/app/watchlist", "Watchlist", "Watchlist", Eye],
  ["/app/asystent", "DealCheck AI", "AI", Bot],
  ["/app/konto", "Konto i pakiet", "Konto", UserRound],
] as const;

export function AppShell({ name, balance, children }: { name: string; balance: number; children: ReactNode }) {
  const path = usePathname();
  const current = NAV.findLast(([href]) => (href === "/app" ? path === href : path.startsWith(href)))?.[0] ?? null;
  return (
    <div className="mx-auto flex w-full max-w-[1560px]">
      <aside className="sticky top-0 hidden h-svh w-[17rem] shrink-0 p-4 lg:block">
        <Glass className="flex h-full flex-col p-3">
          <Link href="/" className="mx-3 mt-3 mb-7 w-fit rounded-s" aria-label="DealCheck, strona główna"><Logo /></Link>
          <GlideNav vertical label="Aplikacja" current={current} className="gap-0.5" itemClass="h-11 gap-3 px-4 text-[0.98rem]" items={NAV.map(([href, label, , Icon]) => ({ href, label, icon: <Icon className="size-[1.15rem]" strokeWidth={1.8} aria-hidden /> }))} />
          <div className="mt-auto grid gap-3 p-1">
            <Link href="/app/konto" className="rounded-m px-3 py-2 text-[0.95rem] hover:bg-white/5"><span className="block truncate font-[540]">{name}</span><span className="text-mute">Dostępne analizy: {balance}</span></Link>
            <ButtonLink href="/analiza" className="w-full"><Plus className="size-4" aria-hidden />Nowa analiza</ButtonLink>
          </div>
        </Glass>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between px-5 pt-5 lg:hidden">
          <Link href="/" className="flex items-center gap-2 rounded-s" aria-label="DealCheck, strona główna"><Mark /><span className="text-[1.12rem] font-[620] tracking-[-0.025em]">DealCheck</span></Link>
          <ButtonLink href="/analiza" className="min-h-10 px-4"><Plus className="size-4" aria-hidden />Nowa analiza</ButtonLink>
        </header>
        <main id="tresc" className="px-5 pt-9 pb-32 sm:px-8 lg:px-10 lg:pt-12 lg:pb-20">{children}</main>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 px-3 bg-linear-to-t from-base via-base/80 to-transparent pt-8 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden pointer-events-none">
        <Glass className="pointer-events-auto mx-auto max-w-lg rounded-[26px]! p-1.5">
          <GlideNav label="Aplikacja" current={current} className="justify-between [&>span]:rounded-[20px]" itemClass={cx("min-h-13 min-w-0 flex-1 flex-col justify-center gap-0.5 rounded-[20px]! text-[0.72rem] font-[520]")} items={NAV.map(([href, , label, Icon]) => ({ href, label, icon: <Icon className="size-5" strokeWidth={1.8} aria-hidden /> }))} />
        </Glass>
      </div>
    </div>
  );
}
