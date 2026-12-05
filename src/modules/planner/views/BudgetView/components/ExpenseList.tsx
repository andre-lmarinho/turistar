"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Entry } from "@/features/budget/types";
import { Button } from "@/ui/components/button";
import { ConfirmationDialog } from "@/ui/components/dialog";
import { InputError } from "@/ui/components/form";
import { Trash2 } from "@/ui/components/icon";
import { Tooltip } from "@/ui/components/tooltip";

import type { LoadStatus } from "../hooks/useBudgetLedger";
import { CATEGORY_META } from "../lib/categoryPresentation";

import { AmountDisplay } from "./AmountDisplay";
import { ExpenseDialogTrigger } from "./ExpenseDialog";

interface Props {
  className?: string;
  entries: Entry[];
  disabled: boolean;
  loadStatus: LoadStatus;
  onRetry: () => void;
  onDelete: (entryId: string) => Promise<boolean>;
}

export function ExpenseList({ className, entries, disabled, loadStatus, onRetry, onDelete }: Props) {
  const t = useTranslations();
  const [pendingDelete, setPendingDelete] = useState<Entry | null>(null);

  return (
    <section className={`min-w-0 ${className ?? ""}`} aria-labelledby="expenses-heading">
      <h2 id="expenses-heading" className="mb-4 font-semibold tracking-[-0.02em]">
        {t("expenses")}
      </h2>

      {loadStatus === "error-stale" ? (
        <div
          role="status"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
          <span>{t("budgetStaleWarning")}</span>
          <Button variant="ghost" onClick={onRetry}>
            {t("retry")}
          </Button>
        </div>
      ) : null}

      <ExpenseListBody
        loadStatus={loadStatus}
        entries={entries}
        disabled={disabled}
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
  onRetry: () => void;
  onRequestDelete: (entry: Entry) => void;
}

function ExpenseListBody({ loadStatus, entries, disabled, onRetry, onRequestDelete }: ExpenseListBodyProps) {
  const t = useTranslations();

  if (loadStatus === "loading") {
    return <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-muted" />;
  }

  if (loadStatus === "error-empty") {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed px-4 py-8">
        <InputError message={t("budgetLoadFailed")} />
        <Button variant="ghost" onClick={onRetry}>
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
    <ul aria-labelledby="expenses-heading" className="overflow-hidden divide-y rounded-xl border bg-card">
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
    <li className="relative flex min-h-16 min-w-0 items-center gap-3 p-3 transition-colors hover:bg-interactive-hover sm:gap-4 sm:p-4">
      <ExpenseDialogTrigger
        type="button"
        payload={entry}
        disabled={disabled}
        aria-label={entry.description}
        render={
          <Button
            variant="ghost"
            className="absolute inset-0 z-0 rounded-none border-0 bg-transparent p-0 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          />
        }
      />

      <div
        aria-hidden="true"
        className="pointer-events-none relative z-10 flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
        <span className="bg-muted/70 text-muted-foreground grid size-9 shrink-0 place-items-center rounded-lg">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block wrap-break-word text-sm font-medium">{entry.description}</span>
          <span className="text-muted-foreground mt-1 block text-xs">{t(meta.labelKey)}</span>
        </span>
        <AmountDisplay value={entry.amount} label={t("amountLabel")} />
      </div>

      <Tooltip content={t("deleteEntry")}>
        <Button
          type="button"
          variant="ghost"
          onClick={onRequestDelete}
          aria-label={t("deleteEntry")}
          disabled={disabled}
          className="relative z-20 hover:text-destructive-text hover:bg-destructive/10 size-10 shrink-0 p-0">
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </Tooltip>
    </li>
  );
}
