"use client";

import { useTranslations } from "next-intl";

import { type Activity, IDEAS_ID, type Itinerary } from "@/features/activity/types";
import type { ActivityDestination, ActivityMove } from "@/features/events/lib/planOperations";
import { ActivityList } from "@/modules/planner/components/ActivityDrag/ActivityDrag";
import { MemberAvatars } from "@/modules/planner/components/MemberAvatars";
import { PlanSection } from "@/modules/planner/components/PlanSection";
import { useGroupOptions } from "@/modules/planner/hooks/useGroupOptions";
import { useNow } from "@/modules/planner/hooks/useToday";
import type { Voting } from "@/modules/planner/hooks/useVoting";
import { Button, IconButton } from "@/ui/components/button";
import { Lightbulb } from "@/ui/components/display";
import { Select } from "@/ui/components/inputs";
import { toast } from "@/ui/components/overlays";
import { planIdeas } from "./planIdeas";

type IdeasSectionProps = Itinerary & {
  /** The only list in view, so adding to it is the main action. */
  single?: boolean;
  /** Missing when nobody else is in the trip. */
  voting?: Voting;
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
  onIdeasPlan: (moves: ActivityMove[]) => void;
};

export function IdeasSection({
  days,
  ideas,
  single,
  voting,
  onActivityMove,
  onIdeasPlan,
}: IdeasSectionProps) {
  const t = useTranslations();
  const now = useNow();
  // One idea is as easy to place by hand.
  const plan = ideas.length > 1 ? planIdeas(days, ideas, now) : [];
  const dayOptions = useGroupOptions(days).filter(({ value }) => value !== IDEAS_ID);

  return (
    <PlanSection
      badge={<Lightbulb aria-hidden="true" className="size-4" />}
      title={t("ideas")}
      action={
        plan.length > 0 && (
          <Button variant="accent" className="-my-1 ms-auto shrink-0" onClick={() => onIdeasPlan(plan)}>
            {t("planMyDays")}
          </Button>
        )
      }>
      {!ideas.length && (
        <p className="px-3 pt-3 text-sm text-pretty text-muted-foreground">{t("ideasHint")}</p>
      )}
      <ActivityList
        group={{ id: IDEAS_ID, activities: ideas }}
        single={single}
        showExplore={single !== false}
        renderAction={(idea) => (
          // It lines up with the title. Without the handler, a press on it would start to drag the card.
          <div
            className="-mt-2 mb-1 ms-13.5 flex min-w-0 basis-full flex-wrap items-center gap-x-2"
            onPointerDown={(event) => event.stopPropagation()}>
            <Select
              aria-label={t("chooseDayFor", { title: idea.title })}
              placeholder={t("chooseDay")}
              options={dayOptions}
              value={null}
              onValueChange={(dayId) => {
                if (dayId === null) return;
                onActivityMove(idea.id, { toDayId: dayId });
                const day = dayOptions.find(({ value }) => value === dayId)?.label ?? "";
                toast.info(t("ideaPlanned", { title: idea.title, day }));
              }}
              className="w-auto border-transparent bg-transparent px-2 text-sm font-medium hover:bg-interactive-hover"
              positionerProps={{ align: "start", sideOffset: 8 }}
            />
            {voting && <IdeaVotes idea={idea} voting={voting} />}
          </div>
        )}
      />
    </PlanSection>
  );
}

function IdeaVotes({ idea, voting }: { idea: Activity; voting: Voting }) {
  const t = useTranslations();
  const voters = voting.votersOf(idea);
  const voted = voters.some(({ userId }) => userId === voting.viewerId);
  const names = voters.map(({ displayName }) => displayName ?? t("userFallback")).join(", ");

  return (
    <div className="ms-auto flex items-center gap-1">
      {voters.length > 0 && (
        <span role="img" aria-label={t("votedBy", { names })} title={names}>
          <MemberAvatars members={voters} size="sm" />
        </span>
      )}
      <IconButton
        icon="Heart"
        label={t("voteFor", { title: idea.title })}
        tooltip={t("vote")}
        aria-pressed={voted}
        iconClassName={voted ? "fill-current" : undefined}
        onClick={() => voting.onVote(idea.id, !voted)}
      />
    </div>
  );
}
