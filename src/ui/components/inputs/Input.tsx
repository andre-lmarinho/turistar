"use client";

import { type ComponentProps, forwardRef, type ReactNode, useId } from "react";
import { useFormContext } from "react-hook-form";

import { cn } from "@/ui/utils/cn";

import { FieldErrorMessage } from "./FieldErrorMessage";
import { inputStyles } from "./inputStyles";
import { Label } from "./Label";

type InputProps = Omit<ComponentProps<"input">, "size" | "ref">;

export type InputFieldProps = InputProps & {
  label?: ReactNode;
  addOnPrefix?: string;
  addOnSuffix?: ReactNode;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, ...props }, ref) {
  return <input {...props} ref={ref} className={cn(inputStyles, className)} />;
});

export const InputField = forwardRef<HTMLInputElement, InputFieldProps>(function InputField(props, ref) {
  const generatedId = useId();
  const form = useFormContext();
  const {
    id: inputId = generatedId,
    name,
    label,
    className,
    addOnPrefix,
    addOnSuffix,
    type = "text",
    style,
    ...passThrough
  } = props;
  const fieldName = name ?? "";

  const error = fieldName ? form?.getFieldState(fieldName, form.formState).error : undefined;
  const errorId = `${inputId}-error`;
  const describedBy =
    [passThrough["aria-describedby"], error ? errorId : undefined].filter(Boolean).join(" ") || undefined;
  const sharedInputProps = {
    ...passThrough,
    id: inputId,
    name: fieldName || undefined,
    type,
    "aria-invalid": error ? true : passThrough["aria-invalid"],
    "aria-describedby": describedBy,
  };

  return (
    <div>
      {label ? <Label htmlFor={inputId}>{label}</Label> : null}
      <div className="relative">
        {addOnPrefix ? (
          <span className="pointer-events-none absolute inset-y-0 inset-s-3 flex items-center text-muted-foreground">
            {addOnPrefix}
          </span>
        ) : null}
        <Input
          {...sharedInputProps}
          ref={ref}
          className={cn(addOnSuffix && "pe-12", className)}
          style={
            addOnPrefix ? { ...style, paddingInlineStart: `calc(${addOnPrefix.length}ch + 1.5rem)` } : style
          }
        />
        {addOnSuffix ? (
          <div className="absolute inset-y-0 inset-e-2 flex items-center">{addOnSuffix}</div>
        ) : null}
      </div>
      {fieldName ? <FieldErrorMessage fieldName={fieldName} id={errorId} /> : null}
    </div>
  );
});
