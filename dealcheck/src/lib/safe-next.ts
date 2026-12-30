/** Przekierowanie po logowaniu wyłącznie w obrębie aplikacji. */
export function safeNext(v: string | string[] | undefined, fallback = "/app"): string {
  if (typeof v !== "string" || !v.startsWith("/")) return fallback;
  try {
    const u = new URL(v, "https://app.invalid");
    return u.origin === "https://app.invalid" && !u.pathname.startsWith("//") ? u.pathname + u.search : fallback;
  } catch {
    return fallback;
  }
}
