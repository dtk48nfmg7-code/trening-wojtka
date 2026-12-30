import { z } from "zod";
import { listingSchema } from "@/core/types";
import { api } from "@/server/api";
import { consume } from "@/server/rate-limit";
import { runAnalysis } from "@/server/services/analyses";

const attachment = z.object({
  kind: z.enum(["screenshot", "photo"]),
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
  base64: z.base64().min(100).max(2_000_000),
});
const body = z.object({ listing: listingSchema, offerId: z.uuid().nullable().default(null), attachments: z.array(attachment).max(6).default([]) });

export const POST = api({ auth: "user", body }, async ({ body, user }) => {
  await consume(`analyze:${user.id}`, 20, 10 * 60_000);
  return runAnalysis(user.id, body);
});
