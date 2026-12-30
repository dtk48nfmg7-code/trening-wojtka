import "server-only";

const cache = new Map<string, { rate: number; date: string; at: number }>();

/** Kurs średni NBP (tabela A). Zwraca null, gdy kursu nie da się ustalić: nie zgadujemy przelicznika. */
export async function toPln(amount: number, currency: string): Promise<{ value: number; note: string | null } | null> {
  if (!(amount > 0)) return null;
  if (currency === "PLN") return { value: amount, note: null };
  if (!/^[A-Z]{3}$/.test(currency)) return null;
  let hit = cache.get(currency);
  if (!hit || Date.now() - hit.at > 12 * 3600_000) {
    try {
      const res = await fetch(`https://api.nbp.pl/api/exchangerates/rates/a/${currency.toLowerCase()}/?format=json`, { signal: AbortSignal.timeout(5_000) });
      if (!res.ok) return null;
      const j = (await res.json()) as { rates: { mid: number; effectiveDate: string }[] };
      hit = { rate: j.rates[0].mid, date: j.rates[0].effectiveDate, at: Date.now() };
      cache.set(currency, hit);
    } catch {
      return null;
    }
  }
  return { value: amount * hit.rate, note: `Kurs średni NBP z ${hit.date}: 1 ${currency} = ${String(hit.rate).replace(".", ",")} zł` };
}
