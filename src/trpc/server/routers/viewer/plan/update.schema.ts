import { z } from "zod";
import { descriptionLimit } from "@/features/plan/lib/tripSettings";

export const updateSchema = z
  .object({
    planId: z.string().trim().min(1),
    title: z.string().trim().min(1).optional(),
    description: z.string().trim().max(descriptionLimit).nullable().optional(),
    destination: z
      .object({
        name: z.string().trim().min(1).max(500),
        latitude: z.number().min(-90).max(90).optional(),
        longitude: z.number().min(-180).max(180).optional(),
        country: z.string().trim().optional(),
      })
      .optional(),
  })
  .refine(
    ({ title, description, destination }) =>
      title !== undefined || description !== undefined || destination !== undefined,
    { message: "At least one plan field must be provided." }
  );

export type UpdateInput = z.infer<typeof updateSchema>;
