import { z } from "zod";
import { getLlm } from "@/server/ai/provider";
import { api } from "@/server/api";
import { AppError } from "@/server/errors";
import { consume } from "@/server/rate-limit";

const image = z.object({ mime: z.enum(["image/jpeg", "image/png", "image/webp"]), base64: z.string().min(100).max(4_000_000) });

/** Odczyt zrzutów przez model. Bez konfiguracji przeglądarka używa lokalnego OCR (src/lib/ocr.ts). */
export const POST = api({ auth: "user", body: z.object({ images: z.array(image).min(1).max(6) }) }, async ({ body, user }) => {
  const llm = getLlm();
  if (!llm) throw new AppError("ai_not_configured", "Model AI nie jest skonfigurowany.", 503);
  await consume(`vision:${user.id}`, 10, 3600_000);
  return llm.readImages(body.images);
});
