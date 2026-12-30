"use client";
import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/glass";
import { Segmented } from "@/components/ui/segmented";
import { authClient, authMessage } from "@/lib/auth-client";

export function AuthForm({ initial, onDone }: { initial: "login" | "register"; onDone: () => void }) {
  const [mode, setMode] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const isNew = mode === "register";

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    const name = String(f.get("name") ?? "").trim();
    if (isNew && !name) return setError("Podaj imię lub nazwę, którą pokażemy w panelu.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Podaj poprawny adres e-mail.");
    if (isNew ? password.length < 10 : !password) return setError(isNew ? "Hasło musi mieć co najmniej 10 znaków." : "Wpisz hasło.");
    setBusy(true);
    setError(null);
    const { error: err } = await (isNew ? authClient.signUp.email({ email, password, name }) : authClient.signIn.email({ email, password })).catch(() => ({ error: { status: 0 } }));
    if (err) {
      setBusy(false);
      return setError(err.status === 0 ? "Brak połączenia. Spróbuj ponownie." : authMessage(err));
    }
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Segmented hideLabel label="Konto" value={mode} onChange={(m) => { setMode(m); setError(null); }} options={[["login", "Mam konto"], ["register", "Nowe konto"]] as const} />
      {isNew && (
        <label className="grid gap-1.5 text-[0.95rem] text-soft">
          Imię lub nazwa
          <input name="name" autoComplete="given-name" maxLength={60} className="field" />
        </label>
      )}
      <label className="grid gap-1.5 text-[0.95rem] text-soft">
        E-mail
        <input name="email" type="email" autoComplete="email" inputMode="email" className="field" aria-describedby={error ? `${id}-e` : undefined} />
      </label>
      <label className="grid gap-1.5 text-[0.95rem] text-soft">
        Hasło
        <input name="password" type="password" autoComplete={isNew ? "new-password" : "current-password"} maxLength={128} className="field" aria-describedby={isNew ? `${id}-h` : undefined} />
        {isNew && <span id={`${id}-h`} className="text-[0.9rem] text-mute">Co najmniej 10 znaków.</span>}
      </label>
      {error && <p id={`${id}-e`} role="alert" className="text-[0.95rem] text-[#e6a79e]">{error}</p>}
      <Button type="submit" disabled={busy} className="mt-1 min-h-12 w-full">{busy ? "Chwila…" : isNew ? "Załóż konto" : "Zaloguj się"}</Button>
      <p className="text-[0.9rem] text-mute">{isNew ? "Konto obejmuje jedną darmową analizę." : "Odzyskiwanie hasła e-mailem nie działa jeszcze w wersji beta."}</p>
    </form>
  );
}
