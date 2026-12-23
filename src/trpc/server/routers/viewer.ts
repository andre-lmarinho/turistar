import { router } from "../trpc";
import { budgetRouter } from "./viewer/budget";
import { eventsRouter } from "./viewer/events";
import { membersRouter } from "./viewer/members";
import { planRouter } from "./viewer/plan";
import { profileRouter } from "./viewer/profile";

export const viewerRouter = router({
  budget: budgetRouter,
  events: eventsRouter,
  members: membersRouter,
  plan: planRouter,
  profile: profileRouter,
});
