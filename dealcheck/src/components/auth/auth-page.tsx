"use client";
import { useRouter } from "next/navigation";
import { Glass } from "@/components/ui/glass";
import { AuthForm } from "./auth-form";

export function AuthPage({ mode, next }: { mode: "login" | "register"; next: string }) {
  const router = useRouter();
  return (
    <section className="shell grid min-h-svh items-center gap-12 pt-28 pb-16 md:grid-cols-[1.1fr_1fr] md:gap-20">
      <div>
        <h1 className="max-w-[14ch] text-[clamp(2.2rem,5vw,3.8rem)] leading-[1.05] tracking-[-0.035em]">{mode === "login" ? "Wróć do swoich analiz" : "Sprawdź pierwszą ofertę za darmo"}</h1>
        <p className="mt-5 max-w-[44ch] text-[1.08rem] text-soft">Raporty, porównania i obserwowane oferty czekają na koncie, na każdym urządzeniu.</p>
      </div>
      <Glass className="p-6 sm:p-8"><AuthForm initial={mode} onDone={() => { router.replace(next); router.refresh(); }} /></Glass>
    </section>
  );
}
