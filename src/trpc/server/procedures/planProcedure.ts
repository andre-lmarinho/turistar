import { z } from "zod";

import { authedProcedure } from "./authedProcedure";

/** Takes the ID of the plan that the call is about. Services and row-level security check access to it. */
export const planProcedure = authedProcedure.input(z.object({ planId: z.string().trim().min(1) }));
