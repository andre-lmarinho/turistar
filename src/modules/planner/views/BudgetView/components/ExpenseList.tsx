"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Entry } from "@/features/budget/types";
import { Button, IconButton } from "@/ui/components/button";
import { surfaceStyles } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";
import { ConfirmationDialog } from "@/ui/components/overlays";

import type { LoadStatus } from "../hooks/useBudgetLedger";
import { CATEGORY_META } from "../lib/categoryPresentation";

import { AmountDisplay } from "./AmountDisplay";
import { ExpenseDialogTrigger } from "./ExpenseDialog";

interface Props {
  className?: string;
  entries: Entry[];
  disabled: boolean;
  loadStatus: LoadStatus;
  isFetching?: boolean;
  onRetry: () => void;
  onDelete: (entryId: string) => Promise<boolean>;
}

export function ExpenseList({
  className,
  entries,
  disabled,
  loadStatus,
  isFetching = false,
  onRetry,
  onDelete,
}: Props) {
  const t = useTranslations();
  const [pendingDelete, setPendingDelete] = useState<Entry | null>(null);

  return (
    <section className={`@container min-w-0 ${className ?? ""}`} aria-labelledby="expenses-heading">
      <h3 id="expenses-heading" className="mb-4 text-base/6 font-semibold">
        {t("expenses")}
      </h3>

      {loadStatus === "error-stale" ? (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-3 py-2 text-sm text-muted-foreground">
          <span>{t("budgetStaleWarning")}</span>
          <Button variant="ghost" disabled={isFetching} loading={isFetching} onClick={onRetry}>
            {t("retry")}
          </Button>
        </div>
      ) : null}

      <ExpenseListBody
        loadStatus={loadStatus}
        entries={entries}
        disabled={disabled}
        isFetching={isFetching}
        onRetry={onRetry}
        onRequestDelete={setPendingDelete}
      />

      <ConfirmationDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={t("deleteEntry")}
        description={t("deleteExpenseConfirm")}
        confirmLabel={t("deleteAction")}
        cancelLabel={t("cancel")}
        closeLabel={t("close")}
        errorMessage={t("budgetDeleteFailed")}
        onConfirm={async () => {
          if (!pendingDelete) return;
          const ok = await onDelete(pendingDelete.id);
          if (!ok) throw new Error(`Unable to delete expense ${pendingDelete.id}`);
        }}
      />
    </section>
  );
}

interface ExpenseListBodyProps {
  loadStatus: LoadStatus;
  entries: Entry[];
  disabled: boolean;
  isFetching: boolean;
  onRetry: () => void;
  onRequestDelete: (entry: Entry) => void;
}

function ExpenseListBody({
  loadStatus,
  entries,
  disabled,
  isFetching,
  onRetry,
  onRequestDelete,
}: ExpenseListBodyProps) {
  const t = useTranslations();

  if (loadStatus === "loading") {
    return (
      <div role="status" className="h-40 rounded-xl border bg-secondary motion-safe:animate-pulse">
        <span className="sr-only">{t("loadingDefault")}</span>
      </div>
    );
  }

  if (loadStatus === "error-empty") {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed px-4 py-8">
        <InputError message={t("budgetLoadFailed")} />
        <Button variant="ghost" disabled={isFetching} loading={isFetching} onClick={onRetry}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-10 text-center text-sm">
        {t("noExpensesYet")}
      </p>
    );
  }

  return (
    <ul
      aria-labelledby="expenses-heading"
      className={surfaceStyles({ className: "overflow-hidden divide-y" })}>
      {entries.map((entry) => (
        <ExpenseRow
          key={entry.id}
          entry={entry}
          disabled={disabled}
          onRequestDelete={() => onRequestDelete(entry)}
        />
      ))}
    </ul>
  );
}

interface ExpenseRowProps {
  entry: Entry;
  disabled: boolean;
  onRequestDelete: () => void;
}

function ExpenseRow({ entry, disabled, onRequestDelete }: ExpenseRowProps) {
  const t = useTranslations();
  const meta = CATEGORY_META[entry.category];
  const Icon = meta.icon;

  return (
    <li className="relative flex min-h-16 min-w-0 items-center gap-3 p-3 motion-safe:transition-colors has-[button:enabled:hover]:bg-interactive-hover sm:gap-4 sm:p-4">
      <ExpenseDialogTrigger
        type="button"
        payload={entry}
        disabled={disabled}
        aria-label={entry.description}
        className="absolute inset-0 z-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed"
      />

      <div className="pointer-events-none relative z-10 grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 @sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,auto)] sm:gap-x-4">
        <span className="bg-muted/70 text-muted-foreground row-span-2 grid size-9 place-items-center rounded-sm @sm:row-span-1">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block wrap-anywhere text-sm font-medium">{entry.description}</span>
          <span className="text-muted-foreground mt-1 block text-xs">{t(meta.labelKey)}</span>
        </span>
        <span className="col-start-2 min-w-0 @sm:col-start-3">
          <AmountDisplay value={entry.amount} label={t("amountLabel")} />
        </span>
      </div>

      <IconButton
        icon="Trash2"
        type="button"
        onClick={onRequestDelete}
        label={t("deleteEntry")}
        disabled={disabled}
        className="relative z-20 hover:text-destructive-text hover:bg-destructive/10 size-10"
      />
    </li>
  );
}
