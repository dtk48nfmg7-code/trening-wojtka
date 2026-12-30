import { z } from "zod";
import { api } from "@/server/api";
import { AppError } from "@/server/errors";
import { consume } from "@/server/rate-limit";
import { importListing } from "@/server/sources";

export const POST = api({ auth: "optional", body: z.object({ url: z.string().trim().max(2000) }) }, async ({ body, user, ip }) => {
  await consume(`import:${user?.id ?? ip}`, 20, 10 * 60_000);
  if (!URL.canParse(body.url) || !/^https?:/.test(body.url)) throw new AppError("bad_url", "To nie wygląda na link do ogłoszenia. Wklej pełny adres, zaczynający się od https://", 422);
  return importListing(body.url);
});
