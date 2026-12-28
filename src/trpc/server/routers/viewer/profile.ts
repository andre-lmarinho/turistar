import { ProfileRepository } from "@/features/profile/repositories/ProfileRepository";
import { createProfileService } from "@/features/profile/services/ProfileService";
import { PhotoUpdateSchema, ProfileUpdateSchema } from "@/features/profile/types";

import { authedProcedure } from "../../procedures/authedProcedure";
import { router } from "../../trpc";

export const profileRouter = router({
  update: authedProcedure
    .input(ProfileUpdateSchema)
    .mutation(({ ctx, input }) => new ProfileRepository(ctx.supabase).updateProfile(ctx.viewer.id, input)),
  setPhoto: authedProcedure
    .input(PhotoUpdateSchema)
    .mutation(({ ctx, input }) => createProfileService(ctx.supabase).setPhoto(ctx.viewer.id, input.image)),
});
