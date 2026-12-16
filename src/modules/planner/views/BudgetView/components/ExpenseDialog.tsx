"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useController, useForm } from "react-hook-form";

import type { DayPlan } from "@/features/activity/types";
import { CATEGORY_KEYS, type CategoryKey, type Entry } from "@/features/budget/types";
import { Button } from "@/ui/components/button";
import { FieldErrorMessage, Form, InputError, InputField, Select } from "@/ui/components/inputs";
import {
  ConfirmationDialog,
  createDialog,
  Dialog,
  DialogContent,
  DialogHeader,
} from "@/ui/components/overlays";

import type { BudgetLedger, ExpenseInput } from "../hooks/useBudgetLedger";
import { CATEGORY_META } from "../lib/categoryPresentation";
import { isValidAmount, parseAmount } from "../lib/money";
import { formatTripDay } from "../lib/tripDay";

type DialogLedger = Pick<BudgetLedger, "saveEntry" | "removeEntry" | "isBusy">;

export interface ExpenseDraft {
  id?: string;
  description: string;
  category: CategoryKey;
  amount: string;
  /** Empty when the expense covers the whole trip. */
  day: string;
}

export const EMPTY_DRAFT: ExpenseDraft = {
  description: "",
  category: "transport",
  amount: "",
  day: "",
};

/** Opens the dialog in edit mode when a payload is provided. */
export const { handle: expenseDialogHandle, Trigger: ExpenseDialogTrigger } = createDialog<Entry>();

interface ExpenseDialogProps {
  ledger: DialogLedger;
  days: DayPlan[];
}

export function ExpenseDialog({ ledger, days }: ExpenseDialogProps) {
  const t = useTranslations();

  return (
    <Dialog handle={expenseDialogHandle}>
      {({ payload }) => {
        const isEditing = payload !== undefined;

        return (
          <DialogContent className="w-[calc(100%-2rem)] max-w-xl">
            <DialogHeader
              title={t(isEditing ? "editEntry" : "addExpense")}
              description={t(isEditing ? "editExpenseDescription" : "addExpenseDescription")}
              closeDisabled={ledger.isBusy}
            />
            <ExpenseFormBody
              // Remount the form on each opening so it uses the current entry as its default values.
              key={payload?.id ?? "new"}
              initialValues={payload ? toDraft(payload) : EMPTY_DRAFT}
              days={days}
              disabled={ledger.isBusy}
              onSave={async (entry) => {
                const saved = await ledger.saveEntry(entry);
                if (saved) expenseDialogHandle.close();
                return saved;
              }}
              onCancel={() => expenseDialogHandle.close()}
              onDelete={
                payload
                  ? async () => {
                      if (!(await ledger.removeEntry(payload.id)))
                        throw new Error(`Unable to delete expense ${payload.id}`);
                      expenseDialogHandle.close();
                    }
                  : undefined
              }
            />
          </DialogContent>
        );
      }}
    </Dialog>
  );
}

interface ExpenseFormBodyProps {
  initialValues: ExpenseDraft;
  days: DayPlan[];
  disabled: boolean;
  onSave: (entry: ExpenseInput) => Promise<boolean>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
}

function ExpenseFormBody({
  initialValues,
  days,
  disabled,
  onSave,
  onCancel,
  onDelete,
}: ExpenseFormBodyProps) {
  const t = useTranslations();
  const format = useFormatter();
  const decimalSeparator = format.number(1.1).charAt(1);
  const form = useForm<ExpenseDraft>({
    // Show the stored amount in the locale's format, so that saving it untouched reads the same value.
    defaultValues: { ...initialValues, amount: initialValues.amount.replace(".", decimalSeparator) },
  });
  const {
    register,
    setError,
    clearErrors,
    control,
    formState: { isSubmitting, errors },
  } = form;
  const categoryField = useController({
    control,
    name: "category",
    rules: { validate: (value) => CATEGORY_KEYS.includes(value) || "categoryRequired" },
  });

  const dayField = useController({ control, name: "day" });

  const idSuffix = initialValues.id ?? "new-expense";
  const isLocked = disabled || isSubmitting;
  const categoryOptions = CATEGORY_KEYS.map((key) => ({
    value: key,
    label: t(CATEGORY_META[key].labelKey),
  }));

  const dayIds = days.map((day) => day.id);
  // Keep a day that is no longer in the trip, so that editing another field does not clear it.
  if (initialValues.day && !dayIds.includes(initialValues.day)) dayIds.push(initialValues.day);
  const dayOptions = [
    { value: "", label: t("wholeTrip") },
    ...dayIds.sort().map((day) => ({ value: day, label: formatTripDay(format, day) })),
  ];

  return (
    <Form
      form={form}
      noValidate
      className="grid gap-5 p-4 sm:p-5"
      onSubmit={async (values) => {
        clearErrors("root.submit");
        const saved = await onSave({
          id: values.id,
          description: values.description.trim(),
          category: values.category,
          amount: parseAmount(values.amount, decimalSeparator),
          day: values.day || null,
        });
        if (!saved) setError("root.submit", { message: t("budgetSaveFailed") });
      }}>
      <InputField
        id={`description-${idSuffix}`}
        label={t("descriptionLabel")}
        autoComplete="off"
        required
        readOnly={isLocked}
        {...register("description", {
          validate: (value) => value.trim().length > 0 || "expenseDescriptionRequired",
        })}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Select
            name={categoryField.field.name}
            value={categoryField.field.value}
            onValueChange={(value) => {
              if (value !== null) categoryField.field.onChange(value);
            }}
            disabled={isLocked}
            label={t("categoryLabel")}
            options={categoryOptions}
            triggerProps={{
              id: `category-${idSuffix}`,
              ref: categoryField.field.ref,
              onBlur: categoryField.field.onBlur,
              "aria-invalid": categoryField.fieldState.invalid,
            }}
          />
          <FieldErrorMessage fieldName="category" />
        </div>
        <div className="relative">
          <span className="text-muted-foreground pointer-events-none absolute top-7 inset-s-3 z-10 flex h-8.5 items-center">
            $
          </span>
          <InputField
            id={`amount-${idSuffix}`}
            label={t("amountLabel")}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className="ps-8 text-end font-semibold tabular-nums"
            readOnly={isLocked}
            {...register("amount", {
              validate: (value) =>
                isValidAmount(parseAmount(value, decimalSeparator)) || "expenseAmountInvalid",
            })}
          />
        </div>
      </div>

      <div>
        <Select
          name={dayField.field.name}
          value={dayField.field.value}
          onValueChange={(value) => dayField.field.onChange(value ?? "")}
          disabled={isLocked}
          label={t("day")}
          options={dayOptions}
          triggerProps={{
            id: `day-${idSuffix}`,
            ref: dayField.field.ref,
            onBlur: dayField.field.onBlur,
          }}
        />
      </div>

      {errors.root?.submit?.message ? <InputError message={errors.root.submit.message} /> : null}

      <div className="flex items-center gap-2">
        {onDelete ? (
          <ConfirmationDialog
            title={t("deleteEntry")}
            description={t("deleteExpenseConfirm")}
            confirmLabel={t("deleteAction")}
            errorMessage={t("budgetDeleteFailed")}
            onConfirm={onDelete}
            trigger={
              <Button
                type="button"
                icon="Trash2"
                variant="ghost"
                disabled={isLocked}
                className="text-muted-foreground">
                {t("deleteAction")}
              </Button>
            }
          />
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <Button type="button" variant="ghost" disabled={isLocked} onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={isLocked} aria-disabled={isLocked} loading={isLocked}>
            {t("saveEntry")}
          </Button>
        </div>
      </div>
    </Form>
  );
}

function toDraft(entry: Entry): ExpenseDraft {
  return { ...entry, amount: String(entry.amount), day: entry.day ?? "" };
}
