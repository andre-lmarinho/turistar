"use client";

import { useTranslations } from "next-intl";
import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "@/ui/components/display/lucide-icons";
import { Tooltip } from "@/ui/components/overlays";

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
          <Tooltip content={toggleLabel}>
            <button
              type="button"
              onClick={toggleVisibility}
              aria-label={toggleLabel}
              aria-pressed={isVisible}
              disabled={props.disabled}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-8 items-center justify-center rounded-sm focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer">
              {isVisible ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </Tooltip>
        }
        {...props}
      />
    );
  }
);
