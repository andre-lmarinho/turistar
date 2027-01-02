"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { pageTitle } from "@/lib/pageTitle";
import { useTRPC } from "@/trpc/client";
import { toast } from "@/ui/components/overlays";

/** The trip name. It is saved when the traveler presses Enter or leaves the field. Trip settings change it too. */
export function PlannerTitle({ planId, initialTitle }: { planId: string; initialTitle: string }) {
  const t = useTranslations();
  const router = useRouter();
  const trpc = useTRPC();
  const { mutateAsync, isPending } = useMutation(trpc.viewer.plan.update.mutationOptions());
  const [title, setTitle] = useState(initialTitle);
  const [savedTitle, setSavedTitle] = useState(initialTitle);
  const [receivedTitle, setReceivedTitle] = useState(initialTitle);
  if (receivedTitle !== initialTitle) {
    setReceivedTitle(initialTitle);
    setSavedTitle(initialTitle);
    setTitle(initialTitle);
  }

  async function save() {
    const previousTitle = savedTitle;
    const nextTitle = title.trim() || previousTitle;
    setTitle(nextTitle);
    if (nextTitle === previousTitle) return;

    setSavedTitle(nextTitle);
    try {
      await mutateAsync({ planId, title: nextTitle });
      router.refresh();
    } catch {
      setSavedTitle(previousTitle);
      toast.error(t("plannerTitleSaveFailed"));
    }
  }

  return (
    <div className="min-w-0 flex-1">
      <title>{pageTitle(title)}</title>
      <h1 className="sr-only">{title.trim() || initialTitle}</h1>
      <input
        id="planner-title"
        name="title"
        aria-label={t("plannerTitleLabel")}
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={() => void save()}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) void save();
          if (event.key === "Escape") {
            event.preventDefault();
            setTitle(savedTitle);
          }
        }}
        readOnly={isPending}
        aria-busy={isPending}
        onFocus={(event) => event.target.select()}
        className="heading-compact field-sizing-content cursor-text max-w-full truncate rounded-md bg-transparent px-2 py-1 md:text-xl/7 motion-safe:transition-colors hover:bg-interactive-hover focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ring read-only:cursor-wait"
      />
      {isPending ? <output className="sr-only">{t("savingChanges")}</output> : null}
    </div>
  );
}
