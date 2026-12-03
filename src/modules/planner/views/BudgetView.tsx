"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import type { DayPlan } from "@/features/activity/types";
import { useBudgetLedger } from "@/features/budget/hooks/useBudgetLedger";
import { summarizeBudget } from "@/features/budget/lib/summarizeBudget";
import type { CategoryKey, Entry } from "@/features/budget/types";
import { CATEGORIES, CHART_COLORS } from "@/features/budget/types";
import { Button } from "@/ui/components/button/Button";
import { ConfirmationDialog } from "@/ui/components/dialog/ConfirmationDialog";
import { Check, DollarSign, Pencil, Plus, Trash2, X } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading/Spinner";
import { Tooltip } from "@/ui/components/tooltip/Tooltip";

const CATEGORY_TRANSLATION_KEYS = {
  transport: "categoryTransport",
  lodging: "categoryLodging",
  food: "categoryFood",
  activities: "categoryActivities",
  shopping: "categoryShopping",
  documents: "categoryDocuments",
} as const;

const currencySymbol = "\u0024";
const inputClasses =
  "h-11 w-full rounded-xl border border-input bg-background px-3 ps-8 text-end text-base font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1";
interface Props {
  active?: boolean;
  mobile?: boolean;
  planId: string;
  days: DayPlan[];
  initialEntries?: Entry[];
}

export function BudgetView({ planId, days, initialEntries, active = true, mobile = false }: Props) {
  const t = useTranslations();
  const ledger = useBudgetLedger(planId, initialEntries);
  const [newDraft, setNewDraft] = useState<ExpenseDraft>(EMPTY_DRAFT);
  const [editDraft, setEditDraft] = useState<ExpenseDraft | null>(null);
  if (!active) return null;
  const entries = ledger.data.entries;
  const { categoryTotals, totalSpent } = summarizeBudget(days, entries);

  return (
    <div className="bg-background h-full w-full overflow-y-auto p-4 md:p-6">
      {ledger.error ? (
        <div className="space-y-2">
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
      <div className="mx-auto grid max-w-screen-2xl min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5 md:contents xl:flex">
          <Summary totalSpent={totalSpent} persistError={ledger.saveFailed ? t("budgetSaveFailed") : null} />
          <CategoryChart totalSpent={totalSpent} categoryTotals={categoryTotals} />
        </div>
        <div className="md:col-span-2 xl:col-span-1">
          <Expenses
            mobile={mobile}
            newDraft={newDraft}
            setNewDraft={setNewDraft}
            editDraft={editDraft}
            setEditDraft={setEditDraft}
            entries={entries}
            onSave={ledger.saveEntry}
            onDelete={ledger.removeEntry}
            disabled={ledger.isPending || Boolean(ledger.error)}
          />
        </div>
      </div>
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
          : "inline-flex items-baseline gap-1 text-2xl font-semibold tracking-[-0.04em] tabular-nums"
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
  totalSpent,
  categoryTotals,
}: {
  totalSpent: number;
  categoryTotals: Record<CategoryKey, number>;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const maxCategoryValue = Math.max(...Object.values(categoryTotals), 0);

  return (
    <section aria-labelledby="budget-categories-heading" className="h-fit border-t pt-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="budget-categories-heading" className="font-semibold tracking-[-0.02em]">
          {t("categories")}
        </h2>
      </div>

      {totalSpent <= 0 ? (
        <p className="bg-muted/35 text-muted-foreground rounded-xl px-3 py-6 text-center text-sm">
          {t("noExpensesYet")}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 md:block">
          {CATEGORIES.map((category, index) => {
            const value = categoryTotals[category.key] || 0;
            const percent = maxCategoryValue > 0 ? Math.min(100, (value / maxCategoryValue) * 100) : 0;
            const { icon: Icon } = category;
            const label = t(CATEGORY_TRANSLATION_KEYS[category.key]);

            return (
              <div key={category.key} className="py-2">
                <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between md:gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Icon size={13} aria-hidden="true" className="text-muted-foreground shrink-0" />
                    <span className="text-sm">{label}</span>
                  </div>
                  <span className="text-muted-foreground shrink-0 text-xs font-medium tabular-nums">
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
                      backgroundColor: CHART_COLORS[index % CHART_COLORS.length],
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
      <article className="bg-muted/60 rounded-xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold tracking-[-0.02em]">{t("totalSpent")}</h2>
            <p className="text-muted-foreground mt-0.5 text-sm">{t("allRecordedExpenses")}</p>
          </div>
          <span className="bg-muted text-foreground inline-flex size-10 shrink-0 items-center justify-center rounded-xl">
            <DollarSign className="size-5" strokeWidth={2.25} aria-hidden="true" />
          </span>
        </div>

        <div className="mt-6">
          <AmountDisplay value={totalSpent} ariaLabel={t("totalSpent")} />
        </div>
        {persistError ? (
          <p role="alert" className="text-destructive-text mt-3 text-sm">
            {persistError}
          </p>
        ) : null}
      </article>
    </section>
  );
}

type ExpenseInput = Omit<Entry, "id"> & { id?: string };
type ExpenseDraft = Omit<ExpenseInput, "amount"> & { amount: string };
const EMPTY_DRAFT: ExpenseDraft = { description: "", category: "transport", amount: "" };

function ExpenseEditor({
  mobile,
  draft,
  setDraft,
  onSave,
  onCancel,
  disabled,
}: {
  mobile: boolean;
  draft: ExpenseDraft;
  setDraft: (draft: ExpenseDraft) => void;
  onSave: (entry: ExpenseInput) => Promise<boolean>;
  onCancel?: () => void;
  disabled: boolean;
}) {
  const t = useTranslations();
  const editing = Boolean(draft.id);
  const Row = mobile ? "li" : "tr";
  const Cell = mobile ? "div" : "td";
  const [submitting, setSubmitting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const submitPending = useRef(false);
  const descriptionRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const decimal = useFormatter().number(1.1).charAt(1);
  const amount = Number(draft.amount.replace(decimal, "."));
  const isInvalid = !Number.isFinite(amount) || !draft.description.trim() || amount <= 0;
  const save = async () => {
    if (submitPending.current || disabled) return;
    if (isInvalid) {
      setShowErrors(true);
      if (!draft.description.trim()) descriptionRef.current?.focus();
      else amountRef.current?.focus();
      return;
    }
    submitPending.current = true;
    setSubmitting(true);
    setShowErrors(false);
    try {
      if (await onSave({ ...draft, description: draft.description.trim(), amount })) {
        if (editing) onCancel?.();
        else setDraft({ ...EMPTY_DRAFT, category: draft.category });
      }
    } finally {
      setSubmitting(false);
      submitPending.current = false;
    }
  };
  const id = draft.id ?? "new-row";
  return (
    <Row
      className={
        mobile
          ? "grid min-w-0 grid-cols-2 border-t py-3 *:first:col-span-2 *:last:col-span-2"
          : "border-border"
      }
      onKeyDown={(event) => {
        if (
          event.key !== "Enter" ||
          event.nativeEvent.isComposing ||
          !(event.target instanceof HTMLInputElement)
        )
          return;
        event.preventDefault();
        void save();
      }}>
      <Cell className="p-2">
        {mobile && (
          <label className="mb-1 block text-xs text-muted-foreground" htmlFor={`description-${id}`}>
            {t("descriptionLabel")}
          </label>
        )}
        <input
          ref={descriptionRef}
          // biome-ignore lint/a11y/noAutofocus: editing replaces the focused Edit button with this input.
          autoFocus={editing}
          id={`description-${id}`}
          name="description"
          aria-label={t("descriptionLabel")}
          aria-invalid={(showErrors && !draft.description.trim()) || undefined}
          aria-describedby={showErrors && !draft.description.trim() ? `description-error-${id}` : undefined}
          value={draft.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          placeholder={t("descriptionLabel")}
          autoComplete="off"
          readOnly={disabled || submitting}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base outline-none focus:ring-2 focus:ring-ring md:h-10 md:text-sm"
        />
        {showErrors && !draft.description.trim() ? (
          <p id={`description-error-${id}`} role="alert" className="text-destructive-text mt-1 text-xs">
            {t("expenseDescriptionRequired")}
          </p>
        ) : null}
      </Cell>
      <Cell className="min-w-0 p-2">
        {mobile && (
          <label className="mb-1 block text-xs text-muted-foreground" htmlFor={`category-${id}`}>
            {t("categoryLabel")}
          </label>
        )}
        <select
          id={`category-${id}`}
          aria-label={t("categoryLabel")}
          value={draft.category}
          disabled={disabled || submitting}
          onChange={(event) => {
            const category = CATEGORIES.find(({ key }) => key === event.target.value);
            if (category) setDraft({ ...draft, category: category.key });
          }}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base outline-none focus:ring-2 focus:ring-ring md:h-10 md:text-sm">
          {CATEGORIES.map(({ key }) => (
            <option key={key} value={key}>
              {t(CATEGORY_TRANSLATION_KEYS[key])}
            </option>
          ))}
        </select>
      </Cell>
      <Cell className="min-w-0 p-2 text-end">
        {mobile && (
          <label className="mb-1 block text-start text-xs text-muted-foreground" htmlFor={`amount-${id}`}>
            {t("amountLabel")}
          </label>
        )}
        <div className="relative">
          <span className="text-muted-foreground pointer-events-none absolute inset-y-0 inset-s-3 flex items-center">
            {currencySymbol}
          </span>
          <input
            id={`amount-${id}`}
            ref={amountRef}
            aria-label={t("amountLabel")}
            aria-invalid={(showErrors && (!Number.isFinite(amount) || amount <= 0)) || undefined}
            aria-describedby={
              showErrors && (!Number.isFinite(amount) || amount <= 0) ? `amount-error-${id}` : undefined
            }
            value={draft.amount}
            readOnly={disabled || submitting}
            onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
            type="text"
            inputMode="decimal"
            placeholder={t("amountLabel")}
            autoComplete="off"
            className={inputClasses}
          />
        </div>
        {showErrors && (!Number.isFinite(amount) || amount <= 0) ? (
          <p id={`amount-error-${id}`} role="alert" className="text-destructive-text mt-1 text-xs">
            {t("expenseAmountInvalid")}
          </p>
        ) : null}
      </Cell>
      <Cell className="p-2 text-end">
        <div className="flex justify-end gap-2">
          <Tooltip content={editing ? t("saveEntry") : t("addExpense")}>
            <button
              type="button"
              onClick={() => void save()}
              aria-label={editing ? t("saveEntry") : t("addExpense")}
              aria-busy={submitting}
              aria-disabled={disabled || submitting}
              className="border-border bg-background inline-flex size-11 items-center justify-center rounded-full border focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-50 md:size-8">
              {submitting ? (
                <Spinner className="size-4" />
              ) : editing ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Plus className="size-4" aria-hidden="true" />
              )}
            </button>
          </Tooltip>
          {onCancel && (
            <Tooltip content={t("cancelEdit")}>
              <button
                type="button"
                onClick={() => {
                  setShowErrors(false);
                  onCancel();
                  if (!editing) descriptionRef.current?.focus();
                }}
                aria-label={t("cancelEdit")}
                disabled={disabled || submitting}
                className="border-border bg-background inline-flex size-11 items-center justify-center rounded-full border focus-visible:ring-2 focus-visible:ring-ring md:size-8">
                <X className="size-4" aria-hidden="true" />
              </button>
            </Tooltip>
          )}
        </div>
      </Cell>
    </Row>
  );
}

function Expenses({
  mobile,
  newDraft,
  setNewDraft,
  editDraft,
  setEditDraft,
  entries,
  onSave,
  onDelete,
  disabled,
}: {
  mobile: boolean;
  newDraft: ExpenseDraft;
  setNewDraft: (draft: ExpenseDraft) => void;
  editDraft: ExpenseDraft | null;
  setEditDraft: (draft: ExpenseDraft | null) => void;
  entries: Entry[];
  onSave: (entry: ExpenseInput) => Promise<boolean>;
  onDelete: (entryId: string) => Promise<void>;
  disabled: boolean;
}) {
  const t = useTranslations();
  const Row = mobile ? "li" : "tr";
  const Cell = mobile ? "div" : "td";
  const Label = mobile ? "div" : "th";
  const [deletingEntry, setDeletingEntry] = useState<Entry | null>(null);
  const focusAfterEdit = useRef<string | null>(null);
  const hasActiveEdit = entries.some((entry) => entry.id === editDraft?.id);
  const renderRow = (entry: Entry) => {
    if (editDraft?.id === entry.id)
      return (
        <ExpenseEditor
          key={entry.id}
          mobile={mobile}
          draft={editDraft}
          setDraft={setEditDraft}
          onSave={onSave}
          onCancel={() => {
            focusAfterEdit.current = entry.id;
            setEditDraft(null);
          }}
          disabled={disabled}
        />
      );
    return (
      <Row
        key={entry.id}
        className={
          mobile ? "grid grid-cols-[minmax(0,1fr)_auto] items-center border-t py-2" : "border-border"
        }>
        <Label scope={mobile ? undefined : "row"} className="wrap-break-word p-2 text-start font-medium">
          {entry.description}
        </Label>
        <Cell className="col-start-1 row-start-2 p-2 text-sm text-muted-foreground">
          {t(CATEGORY_TRANSLATION_KEYS[entry.category])}
        </Cell>
        <Cell className="col-start-2 row-start-1 p-2 text-end">
          <AmountDisplay value={entry.amount} ariaLabel={t("amountLabel")} compact />
        </Cell>
        <Cell className="p-2 text-end">
          <div className="flex justify-end gap-2">
            <Tooltip content={t("editEntry")}>
              <button
                type="button"
                ref={(button) => {
                  if (button && focusAfterEdit.current === entry.id) {
                    focusAfterEdit.current = null;
                    button.focus();
                  }
                }}
                onClick={() => setEditDraft({ ...entry, amount: String(entry.amount) })}
                aria-label={t("editEntry")}
                disabled={disabled || hasActiveEdit}
                className="border-border bg-background inline-flex size-11 items-center justify-center rounded-full border focus-visible:ring-2 focus-visible:ring-ring md:size-8">
                <Pencil className="size-4" aria-hidden="true" />
              </button>
            </Tooltip>
            <Tooltip content={t("deleteEntry")}>
              <button
                type="button"
                onClick={() => setDeletingEntry(entry)}
                aria-label={t("deleteEntry")}
                disabled={disabled}
                className="border-border bg-background inline-flex size-11 items-center justify-center rounded-full border focus-visible:ring-2 focus-visible:ring-ring md:size-8">
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </Tooltip>
          </div>
        </Cell>
      </Row>
    );
  };

  const rows = (
    <>
      {entries.map(renderRow)}
      <ExpenseEditor
        mobile={mobile}
        draft={newDraft}
        setDraft={setNewDraft}
        onSave={onSave}
        disabled={disabled}
        onCancel={
          newDraft.description || newDraft.amount || newDraft.category !== EMPTY_DRAFT.category
            ? () => setNewDraft(EMPTY_DRAFT)
            : undefined
        }
      />
    </>
  );
  return (
    <section className="min-w-0" aria-labelledby="expenses-heading">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="expenses-heading" className="font-semibold tracking-[-0.02em]">
          {t("expenses")}
        </h2>
      </div>
      {mobile ? (
        <ul aria-label={t("expenses")}>{rows}</ul>
      ) : (
        <section
          className="overflow-x-auto overscroll-x-contain rounded-xl focus-visible:ring-2 focus-visible:ring-ring"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: allows keyboard users to scroll the expense table horizontally.
          tabIndex={0}
          aria-label={t("expenseTableCaption")}>
          <table aria-labelledby="expense-table-caption" className="w-full min-w-xl border-collapse text-sm">
            <caption id="expense-table-caption" className="sr-only">
              {t("expenseTableCaption")}
            </caption>
            <thead className="text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th scope="col" className="p-2 text-left font-normal">
                  {t("descriptionLabel")}
                </th>
                <th scope="col" className="p-2 text-left font-normal">
                  {t("categoryLabel")}
                </th>
                <th scope="col" className="w-32 p-2 text-right font-normal">
                  {t("amountLabel")}
                </th>
                <th scope="col" className="p-2 text-right font-normal">
                  {t("actionsLabel")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y border-y">{rows}</tbody>
          </table>
        </section>
      )}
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
