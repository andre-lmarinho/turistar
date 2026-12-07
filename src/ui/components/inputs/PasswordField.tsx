"use client";

import { useTranslations } from "next-intl";
import { forwardRef, useState } from "react";
import { IconButton } from "@/ui/components/button";

import { InputField } from "./Input";
import type { InputFieldProps } from "./types";

export const PasswordField = forwardRef<HTMLInputElement, InputFieldProps>(
  function PasswordField(props, ref) {
    const t = useTranslations();
    const [isVisible, setIsVisible] = useState(false);
    const toggleVisibility = () => setIsVisible((prev) => !prev);
    const toggleLabel = t(isVisible ? "hidePassword" : "showPassword");

    return (
      <InputField
        ref={ref}
        type={isVisible ? "text" : "password"}
        addOnSuffix={
          <IconButton
            icon={isVisible ? "EyeOff" : "Eye"}
            type="button"
            onClick={toggleVisibility}
            label={toggleLabel}
            aria-pressed={isVisible}
            disabled={props.disabled}
            className="text-muted-foreground"
          />
        }
        {...props}
      />
    );
  }
);
