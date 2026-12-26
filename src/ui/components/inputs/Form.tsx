"use client";

import { type ComponentProps, useRef } from "react";
import type { FieldValues, SubmitHandler, UseFormReturn } from "react-hook-form";
import { FormProvider } from "react-hook-form";

type FormProps<T extends FieldValues> = {
  form: UseFormReturn<T>;
  onSubmit: SubmitHandler<T>;
} & Omit<ComponentProps<"form">, "onSubmit">;

export function Form<T extends FieldValues>({ form, onSubmit, children, ...props }: FormProps<T>) {
  // A second submit event can arrive before async validation disables the action.
  const pending = useRef(false);
  return (
    <FormProvider {...form}>
      <form
        {...props}
        onSubmit={async (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (pending.current) return;
          pending.current = true;
          try {
            await form.handleSubmit(onSubmit)(event);
          } finally {
            pending.current = false;
          }
        }}>
        {children}
      </form>
    </FormProvider>
  );
}
