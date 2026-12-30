import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: { default: "DealCheck: sprawdź ogłoszenie, zanim zapłacisz", template: "%s · DealCheck" },
  description: "Wklej ogłoszenie sprzedaży smartfona i sprawdź cenę, stan, kompletność opisu oraz ryzyko, zanim zapłacisz.",
};
export const viewport: Viewport = { themeColor: "#111213", colorScheme: "dark", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body>
        <a href="#tresc" className="btn btn-primary fixed top-3 left-3 z-50 -translate-y-20 focus:translate-y-0">Przejdź do treści</a>
        {children}
      </body>
    </html>
  );
}
