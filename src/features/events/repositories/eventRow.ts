import { z } from "zod";

import type { EventRecord } from "../types";
import { PlanOperationSchema } from "../types";

/** A `plan_events` row, read from the table, from the append RPC, or from Realtime. */
export const EventRowSchema = z
  .object({
    event_id: z.string(),
    version: z.number().positive(),
    event_type: z.string(),
    payload: z.unknown(),
  })
  .transform((row, context): EventRecord => {
    const operation = PlanOperationSchema.safeParse({ type: row.event_type, payload: row.payload });
    if (operation.success) return { ...operation.data, id: row.event_id, version: row.version };
    context.issues.push({
      code: "custom",
      input: row,
      message: `Invalid event at version=${row.version}: ${z.prettifyError(operation.error)}`,
    });
    return z.NEVER;
  });
