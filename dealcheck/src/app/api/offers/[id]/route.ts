import { z } from "zod";
import { api, uuidParam } from "@/server/api";
import { updateOffer } from "@/server/services/offers";

const body = z.object({ favorite: z.boolean().optional(), watched: z.boolean().optional() }).refine((b) => Object.keys(b).length > 0, "Brak zmian");
export const PATCH = api({ auth: "user", body }, ({ body, user, params }) => updateOffer(user.id, uuidParam(params.id), body));
