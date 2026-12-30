import { z } from "zod";
import { api } from "@/server/api";
import { startCheckout } from "@/server/billing";

export const POST = api({ auth: "user", body: z.object({ planId: z.string().max(40) }) }, ({ body, user }) => startCheckout(user.id, body.planId));
