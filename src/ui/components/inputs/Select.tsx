"use client";

import { Select as BaseSelect } from "@base-ui/react/select";
import type * as React from "react";
import { ChevronDown } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";
import { popupStyles } from "../overlays/overlayStyles";
import { inputStyles } from "./inputStyles";
import { Label } from "./Label";

type SelectOption = { value: string; label: string; lang?: string };

type SelectProps = Omit<BaseSelect.Root.Props<string>, "children" | "items"> & {
  options: readonly SelectOption[];
  label?: string;
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
  leadingIcon?: React.ReactNode;
  endAdornment?: React.ReactNode;
  triggerProps?: Omit<
    React.ComponentProps<typeof BaseSelect.Trigger>,
    "children" | "className" | "aria-label"
  >;
  positionerProps?: Omit<React.ComponentProps<typeof BaseSelect.Positioner>, "children" | "className">;
};

export function Select({
  options,
  label,
  placeholder,
  "aria-label": ariaLabel,
  className,
  leadingIcon,
  endAdornment,
  triggerProps,
  positionerProps,
  ...rootProps
}: SelectProps) {
  return (
    <BaseSelect.Root {...rootProps}>
      {label ? <BaseSelect.Label render={<Label />}>{label}</BaseSelect.Label> : null}
      <BaseSelect.Trigger
        {...triggerProps}
        className={cn(
          inputStyles,
          "flex min-w-0 cursor-pointer items-center justify-between gap-2 text-start [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground disabled:opacity-60 data-popup-open:border-ring",
          className
        )}
        aria-label={ariaLabel}>
        {leadingIcon}
        <BaseSelect.Value
          className="min-w-0 truncate"
          lang={options.find(({ value }) => value === rootProps.value)?.lang}>
          {(value) => options.find((option) => option.value === value)?.label ?? placeholder}
        </BaseSelect.Value>
        <BaseSelect.Icon>{endAdornment ?? <ChevronDown aria-hidden="true" />}</BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner {...positionerProps} className="z-60">
          <BaseSelect.Popup
            className={popupStyles({ placement: "anchored", width: "anchor", padding: "menu" })}>
            <BaseSelect.List aria-label={label ?? ariaLabel}>
              {options.map(({ value, label: optionLabel, lang }) => (
                <BaseSelect.Item
                  key={value}
                  value={value}
                  label={optionLabel}
                  className="data-highlighted:bg-interactive-hover data-highlighted:text-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-selected:bg-selection data-selected:text-selection-foreground data-selected:data-highlighted:bg-selection-hover flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-sm px-2 text-sm outline-none">
                  <BaseSelect.ItemText className="min-w-0 wrap-anywhere" lang={lang}>
                    {optionLabel}
                  </BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
