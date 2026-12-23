import { z } from "zod";

import { validEmail } from "@/features/auth/lib/validEmail";

export const addMemberSchema = z.object({
  planId: z.string().trim().min(1),
  email: z.string().trim().refine(validEmail),
  tier: z.enum(["admin", "member"]),
});

export type AddMemberInput = z.infer<typeof addMemberSchema>;
