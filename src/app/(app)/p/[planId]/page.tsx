import { notFound, redirect } from "next/navigation";

import { getViewer } from "@/features/auth/lib/session";

import { createPlanService } from "@/features/plan/services/createPlanService";
import type { PlannerExperience } from "@/features/plan/services/PlanService";
import { ApplicationError } from "@/lib/errors";
import { PlannerView } from "@/modules/planner/planner-view";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ planId: string }>;
  searchParams: Promise<{ dest?: string; [key: string]: string | string[] | undefined }>;
};

export default async function PlannerPlanPage({ params, searchParams }: PageProps) {
  const { planId } = await params;
  const query = await searchParams;
  const { dest } = query;

  let experience: PlannerExperience;
  try {
    const viewer = await getViewer();
    experience = await createPlanService(viewer).getPlannerExperience({
      identifier: planId,
      dest,
    });
  } catch (error) {
    if (error instanceof ApplicationError) {
      if (error.code === "UNAUTHORIZED") {
        redirect(`/login?next=${encodeURIComponent(`/p/${planId}`)}`);
      }
      if (error.code === "NOT_FOUND" || error.code === "FORBIDDEN") {
        notFound();
      }
    }
    throw error;
  }

  if (experience.slug && Object.keys(query).length > 0) redirect(`/p/${experience.slug}`);

  return <PlannerView experience={experience} />;
}
