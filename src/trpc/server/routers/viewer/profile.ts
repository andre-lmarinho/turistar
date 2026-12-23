import { createProfileService } from "@/features/profile/services/ProfileService";
import { ProfileUpdateSchema } from "@/features/profile/types";

import { authedProcedure } from "../../procedures/authedProcedure";
import { router } from "../../trpc";

export const profileRouter = router({
  update: authedProcedure
    .input(ProfileUpdateSchema)
    .mutation(({ ctx, input }) => createProfileService(ctx.supabase).updateProfile(ctx.viewer.id, input)),
});
