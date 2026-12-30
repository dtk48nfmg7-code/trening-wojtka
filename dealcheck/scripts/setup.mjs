// Tworzy .env.local z losowym sekretem sesji. Istniejącego pliku nie zmienia.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (existsSync(".env.local")) console.log(".env.local już istnieje, nic nie zmieniam.");
else {
  const secret = randomBytes(32).toString("base64url");
  writeFileSync(".env.local", readFileSync(".env.example", "utf8").replace(/^BETTER_AUTH_SECRET=.*$/m, `BETTER_AUTH_SECRET=${secret}`), { mode: 0o600 });
  console.log("Utworzono .env.local. Uruchom: npm run dev");
}
