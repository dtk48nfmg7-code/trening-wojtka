"use client";
import { Button, ButtonLink } from "./glass";

export function Failure({ retry, home = "/" }: { retry: () => void; home?: string }) {
  return (
    <section className="shell py-32">
      <h1 className="text-[2.2rem]">Nie udało się wczytać tej strony</h1>
      <p className="mt-3 max-w-[50ch] text-soft">Twoje dane są bezpieczne i niczego nie naliczyliśmy. Spróbuj ponownie za chwilę.</p>
      <div className="mt-7 flex gap-3"><Button onClick={retry}>Spróbuj ponownie</Button><ButtonLink href={home} variant="glass">Wróć</ButtonLink></div>
    </section>
  );
}
