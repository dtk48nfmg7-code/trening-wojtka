import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/auth-page";
import { safeNext } from "@/lib/safe-next";
import { getUser } from "@/server/auth";

export const metadata: Metadata = { title: "Logowanie" };

export default async function Page({ searchParams }: PageProps<"/logowanie">) {
  const next = safeNext((await searchParams).dalej);
  if (await getUser()) redirect(next);
  return <AuthPage mode="login" next={next} />;
}
