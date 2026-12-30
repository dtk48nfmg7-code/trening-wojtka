import type { ReactNode } from "react";

export function PageHead({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
      <div>
        <h1 className="text-[clamp(1.9rem,3.6vw,2.7rem)] tracking-[-0.032em]">{title}</h1>
        {children && <p className="mt-2 max-w-[60ch] text-soft">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="surface rounded-l px-6 py-10 sm:px-10 sm:py-14">
      <h2 className="text-[1.45rem]">{title}</h2>
      <p className="mt-2 max-w-[54ch] text-soft">{children}</p>
      {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}
