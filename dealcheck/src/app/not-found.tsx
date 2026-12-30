import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/glass";

export const metadata: Metadata = { title: "Nie znaleziono" };

export default function NotFound() {
  return (
    <main id="tresc" className="shell grid min-h-svh content-center py-24">
      <h1 className="text-[clamp(2.2rem,5vw,3.6rem)] tracking-[-0.035em]">Tej strony nie ma</h1>
      <p className="mt-4 max-w-[50ch] text-[1.08rem] text-soft">Adres jest niepoprawny albo analiza została usunięta.</p>
      <div className="mt-8 flex flex-wrap gap-3"><ButtonLink href="/app">Przejdź do panelu</ButtonLink><ButtonLink href="/" variant="glass">Strona główna</ButtonLink></div>
    </main>
  );
}
