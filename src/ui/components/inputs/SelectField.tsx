"use client";

import type { ComponentProps } from "react";
import { useController } from "react-hook-form";

import { Select } from "./Select";

type SelectFieldProps = Omit<ComponentProps<typeof Select>, "value" | "defaultValue" | "onValueChange"> & {
  name: string;
};

/** A `Select` for a field of the form around it. */
export function SelectField({ name, triggerProps, ...props }: SelectFieldProps) {
  const { field } = useController({ name });
  return (
    <Select
      {...props}
      name={field.name}
      value={field.value}
      onValueChange={(value) => value !== null && field.onChange(value)}
      triggerProps={{ ...triggerProps, ref: field.ref, onBlur: field.onBlur }}
    />
  );
}
