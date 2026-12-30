import type { Metadata } from "next";
import { AppShell } from "@/components/app/shell";
import { getUser } from "@/server/auth";
import { balance } from "@/server/billing";

export const metadata: Metadata = { robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  // Bez sesji przekierowuje sama strona, bo tylko ona zna swój adres powrotny.
  const user = await getUser();
  if (!user) return children;
  return <AppShell name={user.name} balance={await balance(user.id)}>{children}</AppShell>;
}
