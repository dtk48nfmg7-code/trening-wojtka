/** Błąd z komunikatem, który wolno pokazać użytkownikowi. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export const notFound = () => new AppError("not_found", "Nie znaleźliśmy tego elementu.", 404);
