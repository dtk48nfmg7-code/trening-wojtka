export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) {
    super(message);
  }
}

/** Wywołanie własnego API. Błędy zawsze mają komunikat, który można pokazać użytkownikowi. */
export async function call<T = unknown>(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method, headers: body === undefined ? {} : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError("offline", "Brak połączenia. Sprawdź internet i spróbuj ponownie.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error?.code ?? "internal", data?.error?.message ?? "Coś poszło nie tak. Spróbuj ponownie.", res.status);
  return data as T;
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Coś poszło nie tak. Spróbuj ponownie.");
