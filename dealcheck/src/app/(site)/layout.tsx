import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { getUser } from "@/server/auth";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <>
      <SiteHeader signedIn={!!user} />
      <main id="tresc">{children}</main>
      <SiteFooter />
    </>
  );
}
