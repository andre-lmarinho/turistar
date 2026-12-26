import { notFound, redirect } from "next/navigation";

import { getViewer } from "@/features/auth/lib/session";
import { createPlanService } from "@/features/plan/services/PlanService";
import { ApplicationError } from "@/lib/errors";
import { buildLoginHref, planPath } from "@/lib/urls/paths";
import { JoinedDialog } from "@/modules/planner/components/JoinedDialog";
import { PlannerView } from "@/modules/planner/planner-view";
import { createSupabaseServerClient } from "@/supabase/server";

export const dynamic = "force-dynamic";

/** The address holds the ID of the plan or its public slug. */
export default async function PlannerPlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ planId: string }>;
  searchParams: Promise<{ joined?: string }>;
}) {
  const [{ planId }, { joined }] = await Promise.all([params, searchParams]);
  const viewer = await getViewer();
  if (!viewer) redirect(buildLoginHref(planPath(planId)));

  const experience = await createPlanService(createSupabaseServerClient(), viewer)
    .getPlannerExperience(planId)
    .catch((error: unknown) => {
      if (error instanceof ApplicationError && ["NOT_FOUND", "FORBIDDEN"].includes(error.code)) notFound();
      throw error;
    });

  return (
    <>
      <PlannerView key={experience.planId} experience={experience} />
      {joined === "1" && <JoinedDialog planId={experience.planId} title={experience.title} />}
    </>
  );
}
