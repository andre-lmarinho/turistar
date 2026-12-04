import { authedProcedure } from "../../../procedures/authedProcedure";
import { router } from "../../../trpc";
import { createPlanHandler } from "./create.handler";
import { createPlanSchema } from "./create.schema";
import { deletePlanHandler } from "./delete.handler";
import { deletePlanSchema } from "./delete.schema";
import { updateHandler } from "./update.handler";
import { updateSchema } from "./update.schema";

export const planRouter = router({
  create: authedProcedure.input(createPlanSchema).mutation(createPlanHandler),
  update: authedProcedure.input(updateSchema).mutation(updateHandler),
  delete: authedProcedure.input(deletePlanSchema).mutation(deletePlanHandler),
});
