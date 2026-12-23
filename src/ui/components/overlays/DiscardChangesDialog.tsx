"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";

import { ConfirmationDialog } from "./ConfirmationDialog";

type DiscardChangesDialogProps = Pick<
  ComponentProps<typeof ConfirmationDialog>,
  "open" | "onOpenChange" | "description" | "onConfirm"
>;

/** Asks before a dialog closes with changes that nobody saved. */
export function DiscardChangesDialog(props: DiscardChangesDialogProps) {
  const t = useTranslations();

  return (
    <ConfirmationDialog {...props} title={t("discardSettingsTitle")} confirmLabel={t("discardAction")} />
  );
}
