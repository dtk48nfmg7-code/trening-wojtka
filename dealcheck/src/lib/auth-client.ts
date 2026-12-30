"use client";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Nieprawidłowy e-mail lub hasło.",
  USER_ALREADY_EXISTS: "Konto z tym adresem już istnieje. Zaloguj się.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Konto z tym adresem już istnieje. Zaloguj się.",
  PASSWORD_TOO_SHORT: "Hasło musi mieć co najmniej 10 znaków.",
  PASSWORD_TOO_LONG: "Hasło może mieć najwyżej 128 znaków.",
  INVALID_EMAIL: "Ten adres e-mail wygląda na niepoprawny.",
  INVALID_PASSWORD: "Obecne hasło się nie zgadza.",
  SESSION_EXPIRED: "Sesja wygasła. Zaloguj się ponownie i powtórz operację.",
};

export function authMessage(e: { code?: string; status?: number }): string {
  if (e.status === 429) return "Za dużo prób. Odczekaj minutę i spróbuj ponownie.";
  return MESSAGES[e.code ?? ""] ?? "Nie udało się wykonać operacji. Spróbuj ponownie.";
}
