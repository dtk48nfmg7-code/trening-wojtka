/** Najczęściej ludzie wklejają tekst z aplikacji portalu: wyłuskujemy z niego sam adres. */
export function pickUrl(raw: string): string | null {
  const m = /https?:\/\/[^\s<>"']+/i.exec(raw);
  const candidate = m ? m[0] : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(raw.trim()) ? `https://${raw.trim()}` : null;
  return candidate && URL.canParse(candidate) ? candidate : null;
}
