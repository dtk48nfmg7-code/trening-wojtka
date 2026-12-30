"use client";
import { type ReactNode, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/glass";
import { messageOf } from "@/lib/client";

/** Nieodwracalne operacje zawsze przechodzą przez okno z nazwą tego, co zniknie. */
export function ConfirmButton({ label, title, body, confirm, onConfirm, children, icon, compact }: {
  label: string;
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => Promise<void>;
  children?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      box.current?.close();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button variant="danger" aria-label={compact ? label : undefined} className={compact ? "size-11 px-0" : ""} onClick={() => box.current?.showModal()}>{icon}{!compact && label}</Button>
      <dialog ref={box} aria-labelledby={id} onClick={(e) => e.target === box.current && box.current.close()} className="m-auto w-[min(27rem,calc(100vw-2.5rem))] rounded-l bg-panel p-0 text-ink shadow-[0_40px_90px_-20px_rgb(0_0_0/0.9),inset_0_0_0_1px_rgb(255_255_255/0.08)] backdrop:bg-black/60 open:animate-[rise_0.32s_var(--ease-glide)]">
        <div className="p-6 text-left">
          <h2 id={id} className="text-[1.3rem]">{title}</h2>
          <p className="mt-2 text-soft">{body}</p>
          {children && <div className="mt-4">{children}</div>}
          {error && <p role="alert" className="mt-3 text-[0.95rem] text-[#e6a79e]">{error}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="quiet" onClick={() => box.current?.close()}>Anuluj</Button>
            <Button variant="danger" disabled={busy} onClick={() => void run()} className="bg-[#cc6255]/16">{busy ? "Chwila…" : confirm}</Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
