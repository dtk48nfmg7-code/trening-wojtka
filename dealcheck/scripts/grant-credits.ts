// Ręczne przyznanie analiz testerom bety: npm run credits:grant -- adres@example.com 5
// Wbudowana baza dopuszcza jeden proces naraz, więc najpierw zatrzymaj serwer.
import "./env";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { balance, grantCredits } from "../src/server/billing";
import { getDb, schema } from "../src/server/db";

const [email, raw] = process.argv.slice(2);
const amount = Number(raw);
if (!email || !Number.isInteger(amount) || amount < 1 || amount > 1000) {
  console.error("Użycie: npm run credits:grant -- <e-mail> <liczba 1–1000>");
  process.exit(1);
}
const [u] = await (await getDb()).select().from(schema.user).where(eq(schema.user.email, email.toLowerCase()));
if (!u) {
  console.error("Nie ma konta z tym adresem.");
  process.exit(1);
}
await grantCredits(u.id, amount, randomUUID(), "admin", "Przyznane ręcznie (beta)");
console.log(`Gotowe. Saldo: ${await balance(u.id)}`);
process.exit(0);
