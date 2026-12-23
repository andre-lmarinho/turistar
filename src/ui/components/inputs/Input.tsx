"use client";

import { forwardRef, useId } from "react";
import { useFormContext } from "react-hook-form";

import { cn } from "@/ui/utils/cn";

import { FieldErrorMessage } from "./FieldErrorMessage";
import { inputStyles } from "./inputStyles";
import { Label } from "./Label";
import type { InputFieldProps, InputProps } from "./types";

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, ...props }, ref) {
  return <input {...props} ref={ref} data-slot="input" className={cn(inputStyles, className)} />;
});

export const InputField = forwardRef<HTMLInputElement, InputFieldProps>(function InputField(props, ref) {
  const generatedId = useId();
  const form = useFormContext();
  const { id, name, label, className, addOnSuffix, type = "text", readOnly, ...passThrough } = props;
  const fieldName = name ?? "";

  const inputId = typeof id === "string" && id.trim().length > 0 ? id : generatedId;
  const error = fieldName ? form?.getFieldState(fieldName, form.formState).error : undefined;
  const errorId = `${inputId}-error`;
  const describedBy =
    [passThrough["aria-describedby"], error ? errorId : undefined].filter(Boolean).join(" ") || undefined;
  const sharedInputProps = {
    ...passThrough,
    id: inputId,
    name: fieldName || undefined,
    type,
    readOnly,
    "aria-invalid": error ? true : passThrough["aria-invalid"],
    "aria-describedby": describedBy,
  };

  return (
    <div>
      {label ? <Label htmlFor={inputId}>{label}</Label> : null}
      <div className="relative">
        <Input {...sharedInputProps} ref={ref} className={cn(addOnSuffix && "pe-12", className)} />
        {addOnSuffix ? (
          <div className="absolute inset-y-0 inset-e-2 flex items-center">{addOnSuffix}</div>
        ) : null}
      </div>
      {fieldName ? <FieldErrorMessage fieldName={fieldName} id={errorId} /> : null}
    </div>
  );
});
