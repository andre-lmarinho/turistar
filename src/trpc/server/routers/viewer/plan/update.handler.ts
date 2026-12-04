import { createPlanService } from "@/features/plan/services/createPlanService";

import type { AuthedTRPCContext } from "../../../createContext";
import type { UpdateInput } from "./update.schema";

export async function updateHandler({ ctx, input }: { ctx: AuthedTRPCContext; input: UpdateInput }) {
  return createPlanService(ctx.viewer, ctx.supabase).update(input);
}
