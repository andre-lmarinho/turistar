"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { useForm } from "react-hook-form";

import { CATEGORY_KEYS, type CategoryKey, type Entry } from "@/features/budget/types";
import { Button } from "@/ui/components/button";
import {
  createDialogHandle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTriggerButton,
} from "@/ui/components/dialog";
import { Form, HintsOrErrors, InputError, InputField, Label } from "@/ui/components/form";
import { Spinner } from "@/ui/components/loading";

import type { BudgetLedger, ExpenseInput } from "../hooks/useBudgetLedger";
import { CATEGORY_META } from "../lib/categoryPresentation";
import { isValidAmount, parseAmount } from "../lib/money";

type DialogLedger = Pick<BudgetLedger, "saveEntry" | "isBusy" | "isPending">;

export interface ExpenseDraft {
  id?: string;
  description: string;
  category: CategoryKey;
  amount: string;
}

export const EMPTY_DRAFT: ExpenseDraft = {
  description: "",
  category: "transport",
  amount: "",
};

export const expenseDialogHandle = createDialogHandle<Entry>();

type TriggerProps = Omit<ComponentProps<typeof DialogTriggerButton>, "handle">;

/** Opens the dialog in edit mode when a payload is provided. */
export function ExpenseDialogTrigger(props: TriggerProps) {
  return <DialogTriggerButton {...props} handle={expenseDialogHandle} />;
}

interface ExpenseDialogProps {
  ledger: DialogLedger;
}

export function ExpenseDialog({ ledger }: ExpenseDialogProps) {
  const t = useTranslations();

  return (
    <Dialog handle={expenseDialogHandle}>
      {({ payload }) => {
        const isEditing = payload !== undefined;

        return (
          <DialogContent className="w-[calc(100%-2rem)] max-w-xl rounded-2xl">
            <DialogHeader
              title={t(isEditing ? "editEntry" : "addExpense")}
              description={t(isEditing ? "editExpenseDescription" : "addExpenseDescription")}
              closeDisabled={ledger.isPending}
            />
            <ExpenseFormBody
              // Remount the form on each opening so it uses the current entry as its default values.
              key={payload?.id ?? "new"}
              initialValues={payload ? toDraft(payload) : EMPTY_DRAFT}
              disabled={ledger.isBusy}
              onSave={async (entry) => {
                const saved = await ledger.saveEntry(entry);
                if (saved) expenseDialogHandle.close();
                return saved;
              }}
              onCancel={() => expenseDialogHandle.close()}
            />
          </DialogContent>
        );
      }}
    </Dialog>
  );
}

interface ExpenseFormBodyProps {
  initialValues: ExpenseDraft;
  disabled: boolean;
  onSave: (entry: ExpenseInput) => Promise<boolean>;
  onCancel: () => void;
}

function ExpenseFormBody({ initialValues, disabled, onSave, onCancel }: ExpenseFormBodyProps) {
  const t = useTranslations();
  const format = useFormatter();
  const decimalSeparator = format.number(1.1).charAt(1);
  const form = useForm<ExpenseDraft>({ defaultValues: initialValues });
  const {
    register,
    setError,
    clearErrors,
    formState: { isSubmitting, errors },
  } = form;

  const idSuffix = initialValues.id ?? "new-expense";
  const isLocked = disabled || isSubmitting;

  return (
    <Form
      form={form}
      noValidate
      className="grid gap-5 p-5 sm:p-6"
      onSubmit={async (values) => {
        clearErrors("root.submit");
        const saved = await onSave({
          id: values.id,
          description: values.description.trim(),
          category: values.category,
          amount: parseAmount(values.amount, decimalSeparator),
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
          <Label htmlFor={`category-${idSuffix}`}>{t("categoryLabel")}</Label>
          <select
            id={`category-${idSuffix}`}
            disabled={isLocked}
            aria-invalid={Boolean(errors.category)}
            className="border-input bg-background text-foreground focus:ring-ring h-10 w-full rounded-md border px-3 text-base focus:ring-1 disabled:cursor-not-allowed disabled:bg-muted"
            {...register("category", {
              validate: (value) => CATEGORY_KEYS.includes(value) || "categoryRequired",
            })}>
            {CATEGORY_KEYS.map((key) => (
              <option key={key} value={key}>
                {t(CATEGORY_META[key].labelKey)}
              </option>
            ))}
          </select>
          <HintsOrErrors fieldName="category" />
        </div>

        <div className="relative">
          <span className="text-muted-foreground pointer-events-none absolute inset-y-0 inset-s-3 flex items-center">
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

      {errors.root?.submit?.message ? <InputError message={errors.root.submit.message} /> : null}

      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" disabled={isLocked} onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={isLocked} aria-busy={isLocked} aria-disabled={isLocked}>
          {isLocked ? <Spinner className="size-4" /> : null}
          {t("saveEntry")}
        </Button>
      </div>
    </Form>
  );
}

function toDraft(entry: Entry): ExpenseDraft {
  return { ...entry, amount: String(entry.amount) };
}
