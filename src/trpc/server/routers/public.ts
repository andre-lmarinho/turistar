import { z } from "zod";

import { createProfileService } from "@/features/profile/services/ProfileService";
import { createSupabaseServiceRoleClient } from "@/supabase/serviceRole";

import { publicProcedure } from "../procedures/publicProcedure";
import { router } from "../trpc";

export const publicRouter = router({
  profile: router({
    availability: publicProcedure
      .input(z.object({ username: z.string().trim().min(1) }))
      .query(async ({ input }) => ({
        available: await createProfileService(createSupabaseServiceRoleClient()).isUsernameAvailable(
          input.username
        ),
      })),
  }),
});
