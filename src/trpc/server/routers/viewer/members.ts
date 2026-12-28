import { z } from "zod";

import { validEmail } from "@/features/auth/lib/validEmail";
import { MembersRepository } from "@/features/members/repositories/MembersRepository";
import { createMembersService } from "@/features/members/services/MembersService";
import { ShareTierSchema } from "@/features/members/types";

import { authedProcedure } from "../../procedures/authedProcedure";
import { planProcedure } from "../../procedures/planProcedure";
import { router } from "../../trpc";

const memberInput = z.object({ userId: z.string().trim().min(1) });

/** The database functions behind each change check who may make it. */
export const membersRouter = router({
  get: planProcedure.query(({ ctx, input }) => createMembersService(ctx.supabase).getMembers(input.planId)),
  createInviteLink: planProcedure.mutation(({ ctx, input }) =>
    createMembersService(ctx.supabase).createInviteLink(input.planId)
  ),
  deleteInviteLink: planProcedure.mutation(({ ctx, input }) =>
    new MembersRepository(ctx.supabase).deleteInviteLink(input.planId)
  ),
  add: planProcedure
    .input(z.object({ email: z.string().trim().refine(validEmail), tier: ShareTierSchema }))
    .mutation(({ ctx, input }) =>
      new MembersRepository(ctx.supabase).addMemberByEmail(input.planId, input.email, input.tier)
    ),
  update: planProcedure
    .input(memberInput.extend({ tier: ShareTierSchema }))
    .mutation(({ ctx, input }) =>
      new MembersRepository(ctx.supabase).updateMemberTier(input.planId, input.userId, input.tier)
    ),
  remove: planProcedure
    .input(memberInput)
    .mutation(({ ctx, input }) =>
      new MembersRepository(ctx.supabase).removeMember(input.planId, input.userId)
    ),
  leave: planProcedure.mutation(({ ctx, input }) =>
    new MembersRepository(ctx.supabase).leavePlan(input.planId)
  ),
  acceptInvite: authedProcedure
    .input(z.object({ token: z.uuid() }))
    .mutation(({ ctx, input }) => createMembersService(ctx.supabase).acceptInvite(input.token)),
});
