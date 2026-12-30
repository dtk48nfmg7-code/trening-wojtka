import { z } from "zod";
import { api, uuidParam } from "@/server/api";
import { consume } from "@/server/rate-limit";
import { refreshPrice } from "@/server/services/offers";

const body = z.object({ price: z.number().int().positive().max(100_000).nullable().default(null) });
export const POST = api({ auth: "user", body }, async ({ body, user, params }) => {
  await consume(`refresh:${user.id}`, 30, 10 * 60_000);
  return refreshPrice(user.id, uuidParam(params.id), body.price);
});
