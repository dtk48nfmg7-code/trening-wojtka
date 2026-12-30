import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/auth-page";
import { safeNext } from "@/lib/safe-next";
import { getUser } from "@/server/auth";

export const metadata: Metadata = { title: "Nowe konto" };

export default async function Page({ searchParams }: PageProps<"/rejestracja">) {
  const next = safeNext((await searchParams).dalej);
  if (await getUser()) redirect(next);
  return <AuthPage mode="register" next={next} />;
}
