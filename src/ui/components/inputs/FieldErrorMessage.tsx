"use client";

import { type AppConfig, useTranslations } from "next-intl";
import { useFormContext } from "react-hook-form";

import { InputError } from "./InputError";

type FieldErrorMessageProps = {
  fieldName: string;
  id?: string;
};

export function FieldErrorMessage({ fieldName, id }: FieldErrorMessageProps) {
  const t = useTranslations();
  const methods = useFormContext();

  if (!methods) return null;

  const { formState } = methods;
  const fieldError = methods.getFieldState(fieldName, formState).error;
  const isFieldError = fieldError && "message" in fieldError && !fieldError.root;
  const message = isFieldError && typeof fieldError.message === "string" ? fieldError.message : null;

  if (message) return <InputError id={id} message={t(message as keyof AppConfig["Messages"])} />;
  return null;
}
