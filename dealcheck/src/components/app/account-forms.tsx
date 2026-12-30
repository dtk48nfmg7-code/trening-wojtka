"use client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/glass";
import { authClient, authMessage } from "@/lib/auth-client";
import { ConfirmButton } from "./confirm-button";

type Note = { bad: boolean; text: string } | null;
const Status = ({ note }: { note: Note }) => <p aria-live="polite" className={`text-[0.95rem] ${note?.bad ? "text-[#e6a79e]" : "text-soft"}`}>{note?.text}</p>;

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [note, setNote] = useState<Note>(null);
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next = String(new FormData(e.currentTarget).get("name")).trim();
    if (!next) return setNote({ bad: true, text: "Nazwa nie może być pusta." });
    const { error } = await authClient.updateUser({ name: next });
    setNote(error ? { bad: true, text: authMessage(error) } : { bad: false, text: "Zapisano." });
    if (!error) router.refresh();
  };
  return (
    <form onSubmit={save} className="grid max-w-md gap-4">
      <label className="grid gap-1.5 text-[0.95rem] text-soft">Imię lub nazwa<input name="name" defaultValue={name} maxLength={60} autoComplete="given-name" className="field" /></label>
      <label className="grid gap-1.5 text-[0.95rem] text-soft">E-mail<input value={email} readOnly className="field text-mute" /></label>
      <div className="flex items-center gap-4"><Button type="submit" variant="glass">Zapisz</Button><Status note={note} /></div>
    </form>
  );
}

export function PasswordForm() {
  const [note, setNote] = useState<Note>(null);
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const newPassword = String(f.get("next"));
    if (newPassword.length < 10) return setNote({ bad: true, text: "Nowe hasło musi mieć co najmniej 10 znaków." });
    const { error } = await authClient.changePassword({ currentPassword: String(f.get("current")), newPassword, revokeOtherSessions: true });
    setNote(error ? { bad: true, text: authMessage(error) } : { bad: false, text: "Hasło zmienione. Inne urządzenia wylogowaliśmy." });
    if (!error) form.reset();
  };
  return (
    <form onSubmit={save} className="grid max-w-md gap-4">
      <label className="grid gap-1.5 text-[0.95rem] text-soft">Obecne hasło<input name="current" type="password" autoComplete="current-password" className="field" /></label>
      <label className="grid gap-1.5 text-[0.95rem] text-soft">Nowe hasło<input name="next" type="password" autoComplete="new-password" className="field" /></label>
      <div className="flex items-center gap-4"><Button type="submit" variant="glass">Zmień hasło</Button><Status note={note} /></div>
    </form>
  );
}

export function SessionActions() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [note, setNote] = useState<Note>(null);
  const leave = () => { router.replace("/"); router.refresh(); };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Button variant="glass" onClick={() => void authClient.signOut().then(({ error }) => (error ? setNote({ bad: true, text: authMessage(error) }) : leave()))}><LogOut className="size-4" aria-hidden />Wyloguj się</Button>
        <ConfirmButton
          label="Usuń konto"
          title="Usunąć konto na stałe?"
          body="Znikną wszystkie analizy, zdjęcia, rozmowy i niewykorzystane analizy. Tej operacji nie da się cofnąć."
          confirm="Usuń konto"
          onConfirm={async () => {
            const { error } = await authClient.deleteUser({ password });
            if (error) throw new Error(error.code === "INVALID_PASSWORD" ? "Hasło się nie zgadza." : authMessage(error));
            leave();
          }}
        >
          <label className="grid gap-1.5 text-[0.95rem] text-soft">Potwierdź hasłem<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field" /></label>
        </ConfirmButton>
      </div>
      <Status note={note} />
    </div>
  );
}
