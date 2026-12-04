"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import type { DayPlan } from "@/features/activity/types";
import { useBudgetLedger } from "@/features/budget/hooks/useBudgetLedger";
import { summarizeBudget } from "@/features/budget/lib/summarizeBudget";
import type { CategoryKey, Entry } from "@/features/budget/types";
import { CATEGORIES, CHART_COLORS } from "@/features/budget/types";
import { Button } from "@/ui/components/button";
import { ConfirmationDialog, Dialog, DialogContent, DialogHeader } from "@/ui/components/dialog";
import { Form, HintsOrErrors, InputError, InputField, Label } from "@/ui/components/form";
import { DollarSign, Plus, Trash2 } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading";
import { Tooltip } from "@/ui/components/tooltip";

const CATEGORY_TRANSLATION_KEYS = {
  transport: "categoryTransport",
  lodging: "categoryLodging",
  food: "categoryFood",
  activities: "categoryActivities",
  shopping: "categoryShopping",
  documents: "categoryDocuments",
} as const;

const currencySymbol = "\u0024";

interface Props {
  active?: boolean;
  planId: string;
  days: DayPlan[];
  initialEntries?: Entry[];
}

type ExpenseInput = Omit<Entry, "id"> & { id?: string };
type ExpenseDraft = Omit<ExpenseInput, "amount"> & { amount: string };
const EMPTY_DRAFT: ExpenseDraft = { description: "", category: "transport", amount: "" };

export function BudgetView({ planId, days, initialEntries, active = true }: Props) {
  const t = useTranslations();
  const ledger = useBudgetLedger(planId, initialEntries);
  const [newDraft, setNewDraft] = useState<ExpenseDraft>(EMPTY_DRAFT);
  const [editDraft, setEditDraft] = useState<ExpenseDraft | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  if (!active) return null;

  const entries = ledger.data.entries;
  const { categoryTotals, totalSpent } = summarizeBudget(days, entries);
  const disabled = ledger.isPending || Boolean(ledger.error);

  function startNewExpense() {
    setEditDraft(null);
    setEditorOpen(true);
  }

  function startEditingExpense(entry: Entry) {
    setEditDraft({ ...entry, amount: String(entry.amount) });
    setEditorOpen(true);
  }

  return (
    <div className="bg-muted h-full w-full overflow-y-auto p-4 md:p-6">
      {ledger.error ? (
        <div className="mb-5 space-y-2">
          <p role="alert" className="text-destructive-text text-sm">
            {t("budgetLoadFailed")}
          </p>
          <Button
            variant="ghost"
            disabled={ledger.isFetching}
            aria-busy={ledger.isFetching}
            onClick={() => void ledger.refetch()}
            className="gap-2">
            {ledger.isFetching ? <Spinner className="size-4" /> : null}
            {t("retry")}
          </Button>
        </div>
      ) : null}
      <div className="mx-auto max-w-screen-2xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-xl font-semibold tracking-[-0.03em] md:text-2xl">
            {t("expenses")}
          </h2>
          <Button type="button" onClick={startNewExpense} className="shrink-0 gap-2">
            <Plus className="size-4" aria-hidden="true" />
            {t("addExpense")}
          </Button>
        </header>
        <Summary totalSpent={totalSpent} persistError={ledger.saveFailed ? t("budgetSaveFailed") : null} />
        <div className="mt-6 grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <Expenses
            className="order-2 xl:order-1"
            entries={entries}
            onEdit={startEditingExpense}
            onDelete={ledger.removeEntry}
            disabled={disabled}
          />
          <CategoryChart
            className="order-1 xl:order-2"
            totalSpent={totalSpent}
            categoryTotals={categoryTotals}
          />
        </div>
      </div>
      <Dialog
        open={editorOpen}
        onOpenChange={(open) => {
          if (!open) setEditorOpen(false);
        }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-xl rounded-2xl">
          <DialogHeader
            title={t(editDraft ? "editEntry" : "addExpense")}
            description={t(editDraft ? "editExpenseDescription" : "addExpenseDescription")}
            closeDisabled={ledger.isPending}
          />
          <ExpenseEditor
            key={editDraft?.id ?? "new-expense"}
            draft={editDraft ?? newDraft}
            setDraft={editDraft ? setEditDraft : setNewDraft}
            onSave={ledger.saveEntry}
            onCancel={() => setEditorOpen(false)}
            onSaved={() => {
              setEditorOpen(false);
              setEditDraft(null);
              setNewDraft(EMPTY_DRAFT);
            }}
            disabled={disabled}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AmountDisplay({
  value,
  compact = false,
  ariaLabel = "Amount",
}: {
  value: number;
  compact?: boolean;
  ariaLabel?: string;
}) {
  const formattedValue = useFormatter().number(value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const accessibleLabel = (ariaLabel || "Amount").concat(": ", currencySymbol, formattedValue);

  return (
    <span
      role="img"
      aria-label={accessibleLabel}
      className={
        compact
          ? "inline-flex items-baseline gap-1 text-base font-semibold tracking-[-0.02em] tabular-nums"
          : "inline-flex items-baseline gap-1 text-2xl font-semibold tracking-[-0.04em] tabular-nums md:text-3xl"
      }>
      <span
        className={
          compact
            ? "text-current text-xs font-medium opacity-65"
            : "text-current text-base font-medium opacity-65"
        }>
        {currencySymbol}
      </span>
      <span>{formattedValue}</span>
    </span>
  );
}

export function CategoryChart({
  className,
  totalSpent,
  categoryTotals,
}: {
  className?: string;
  totalSpent: number;
  categoryTotals: Record<CategoryKey, number>;
}) {
  const t = useTranslations();
  const format = useFormatter();

  return (
    <section className={`min-w-0 ${className ?? ""}`} aria-labelledby="budget-categories-heading">
      <h2 id="budget-categories-heading" className="mb-3 font-semibold tracking-[-0.02em]">
        {t("categories")}
      </h2>
      {totalSpent <= 0 ? (
        <p className="bg-muted/35 text-muted-foreground rounded-xl px-3 py-6 text-center text-sm">
          {t("noExpensesYet")}
        </p>
      ) : (
        <div className="divide-y">
          {[...CATEGORIES]
            .sort((left, right) => categoryTotals[right.key] - categoryTotals[left.key])
            .map((category) => {
              const value = categoryTotals[category.key] || 0;
              const percent = Math.min(100, (value / totalSpent) * 100);
              const { icon: Icon } = category;
              const label = t(CATEGORY_TRANSLATION_KEYS[category.key]);
              const colorIndex = CATEGORIES.findIndex(({ key }) => key === category.key);

              return (
                <div key={category.key} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon size={16} aria-hidden="true" className="text-muted-foreground shrink-0" />
                      <span className="truncate text-sm">{label}</span>
                    </span>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      ${format.number(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(percent)}
                    aria-label={`${label} ${t("usage")} ${Math.round(percent)}%`}
                    className="bg-muted mt-2 h-1.5 rounded-full">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${percent}%`,
                        backgroundColor: CHART_COLORS[colorIndex % CHART_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </section>
  );
}

export function Summary({ totalSpent, persistError }: { totalSpent: number; persistError: string | null }) {
  const t = useTranslations();
  return (
    <section aria-label={t("totalSpent")}>
      <article className="bg-card flex min-w-0 items-center justify-between gap-4 rounded-xl border p-4 md:px-6 md:py-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="bg-muted inline-flex size-10 shrink-0 items-center justify-center rounded-lg">
            <DollarSign className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-medium">{t("totalSpent")}</h3>
            <p className="text-muted-foreground mt-0.5 text-xs md:text-sm">{t("allRecordedExpenses")}</p>
          </div>
        </div>
        <AmountDisplay value={totalSpent} ariaLabel={t("totalSpent")} />
        {persistError ? (
          <p role="alert" className="text-destructive-text text-sm">
            {persistError}
          </p>
        ) : null}
      </article>
    </section>
  );
}

function ExpenseEditor({
  draft,
  setDraft,
  onSave,
  onCancel,
  onSaved,
  disabled,
}: {
  draft: ExpenseDraft;
  setDraft: (draft: ExpenseDraft) => void;
  onSave: (entry: ExpenseInput) => Promise<boolean>;
  onCancel: () => void;
  onSaved: () => void;
  disabled: boolean;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const id = draft.id ?? "new-expense";
  const form = useForm<ExpenseDraft>({ defaultValues: draft });
  const {
    register,
    setError,
    clearErrors,
    formState: { isSubmitting, errors },
  } = form;
  useEffect(() => {
    const subscription = form.watch((values) => {
      if (values.description !== undefined && values.category !== undefined && values.amount !== undefined) {
        setDraft({
          id: values.id,
          description: values.description,
          category: values.category,
          amount: values.amount,
        });
      }
    });
    return () => subscription.unsubscribe();
  }, [form, setDraft]);
  useEffect(() => form.reset(draft), [draft, form]);

  return (
    <Form
      form={form}
      noValidate
      className="grid gap-4 p-4"
      onSubmit={async (values) => {
        clearErrors("root.submit");
        const amount = Number(values.amount.replace(format.number(1.1).charAt(1), "."));
        if (await onSave({ ...values, description: values.description.trim(), amount })) {
          onSaved();
        } else {
          setError("root.submit", { message: t("budgetSaveFailed") });
        }
      }}>
      <InputField
        id={`description-${id}`}
        label={t("descriptionLabel")}
        autoComplete="off"
        required
        readOnly={disabled || isSubmitting}
        {...register("description", {
          validate: (value) => Boolean(value.trim()) || "expenseDescriptionRequired",
        })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`category-${id}`}>{t("categoryLabel")}</Label>
          <select
            id={`category-${id}`}
            disabled={disabled || isSubmitting}
            aria-invalid={Boolean(form.formState.errors.category)}
            {...register("category", {
              validate: (value) => CATEGORIES.some(({ key }) => key === value) || "categoryRequired",
            })}
            className="border-input bg-background text-foreground focus:ring-ring h-10 w-full rounded-md border px-3 text-base focus:ring-1 disabled:cursor-not-allowed disabled:bg-muted">
            {CATEGORIES.map(({ key }) => (
              <option key={key} value={key}>
                {t(CATEGORY_TRANSLATION_KEYS[key])}
              </option>
            ))}
          </select>
          <HintsOrErrors fieldName="category" />
        </div>
        <div>
          <div className="relative">
            <span className="text-muted-foreground pointer-events-none absolute inset-y-0 inset-s-3 flex items-center">
              {currencySymbol}
            </span>
            <InputField
              id={`amount-${id}`}
              label={t("amountLabel")}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              className="ps-8 text-end font-semibold tabular-nums"
              readOnly={disabled || isSubmitting}
              {...register("amount", {
                validate: (value) => {
                  const amount = Number(value.replace(format.number(1.1).charAt(1), "."));
                  return (Number.isFinite(amount) && amount > 0) || "expenseAmountInvalid";
                },
              })}
            />
          </div>
        </div>
      </div>
      {errors.root?.submit?.message ? <InputError message={errors.root.submit.message} /> : null}
      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" disabled={disabled || isSubmitting} onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" aria-busy={isSubmitting} aria-disabled={disabled || isSubmitting}>
          {isSubmitting ? <Spinner className="size-4" /> : null}
          {t("saveEntry")}
        </Button>
      </div>
    </Form>
  );
}

function Expenses({
  className,
  entries,
  onEdit,
  onDelete,
  disabled,
}: {
  className?: string;
  entries: Entry[];
  onEdit: (entry: Entry) => void;
  onDelete: (entryId: string) => Promise<void>;
  disabled: boolean;
}) {
  const t = useTranslations();
  const [deletingEntry, setDeletingEntry] = useState<Entry | null>(null);

  return (
    <section className={`min-w-0 ${className ?? ""}`} aria-labelledby="expenses-heading">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="expenses-heading" className="font-semibold tracking-[-0.02em]">
          {t("expenses")}
        </h2>
      </div>
      <section aria-label={t("expenseTableCaption")} className="grid gap-3">
        {entries.map((entry) => {
          const category = CATEGORIES.find(({ key }) => key === entry.category);
          const Icon = category?.icon;
          return (
            <article
              key={entry.id}
              className="bg-card flex min-w-0 items-center gap-3 rounded-xl border p-3 transition-colors hover:bg-interactive-hover sm:gap-4 sm:p-4">
              <button
                type="button"
                disabled={disabled}
                aria-label={entry.description}
                onClick={() => onEdit(entry)}
                className="flex min-w-0 flex-1 items-center gap-3 text-start focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-ring sm:gap-4">
                <span className="bg-muted text-muted-foreground grid size-10 shrink-0 place-items-center rounded-lg">
                  {Icon ? <Icon size={18} aria-hidden="true" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block wrap-break-word text-sm font-medium">{entry.description}</span>
                  <span className="text-muted-foreground mt-1 block text-xs">
                    {t(CATEGORY_TRANSLATION_KEYS[entry.category])}
                  </span>
                </span>
                <AmountDisplay value={entry.amount} ariaLabel={t("amountLabel")} compact />
              </button>
              <Tooltip content={t("deleteEntry")}>
                <button
                  type="button"
                  onClick={() => setDeletingEntry(entry)}
                  aria-label={t("deleteEntry")}
                  disabled={disabled}
                  className="text-muted-foreground hover:text-destructive-text inline-flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-ring">
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </Tooltip>
            </article>
          );
        })}
        {entries.length === 0 ? (
          <p className="bg-card text-muted-foreground rounded-xl border px-3 py-8 text-center text-sm">
            {t("noExpensesYet")}
          </p>
        ) : null}
      </section>
      <ConfirmationDialog
        open={Boolean(deletingEntry)}
        onOpenChange={(open) => {
          if (!open) setDeletingEntry(null);
        }}
        title={t("deleteEntry")}
        description={t("deleteExpenseConfirm")}
        confirmLabel={t("deleteAction")}
        cancelLabel={t("cancel")}
        closeLabel={t("close")}
        errorMessage={t("budgetDeleteFailed")}
        onConfirm={async () => {
          if (deletingEntry) await onDelete(deletingEntry.id);
        }}
      />
    </section>
  );
}
