import { z } from "zod";
import { api, uuidParam } from "@/server/api";
import { deleteAnalysis } from "@/server/services/analyses";

export const DELETE = api<z.ZodType, "user">({ auth: "user" }, ({ user, params }) => deleteAnalysis(user.id, uuidParam(params.id)));
