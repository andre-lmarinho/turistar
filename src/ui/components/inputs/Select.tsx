"use client";

import { Select as BaseSelect } from "@base-ui/react/select";
import type * as React from "react";
import { ChevronDown } from "@/ui/components/display";
import { popupStyles } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { inputStyles } from "./inputStyles";
import { Label } from "./Label";

type SelectOption = { value: string; label: string; lang?: string };

type SelectProps = Omit<BaseSelect.Root.Props<string>, "children" | "items"> & {
  options: readonly SelectOption[];
  label?: React.ReactNode;
  "aria-label"?: string;
  className?: string;
  triggerVariant?: "input" | "button";
  leadingIcon?: React.ReactNode;
  endAdornment?: React.ReactNode;
  valueLang?: string;
  triggerProps?: Omit<React.ComponentProps<typeof BaseSelect.Trigger>, "children" | "className">;
  positionerProps?: Omit<React.ComponentProps<typeof BaseSelect.Positioner>, "children">;
};

export function Select({
  options,
  label,
  "aria-label": ariaLabel,
  className,
  triggerVariant = "input",
  leadingIcon,
  endAdornment,
  valueLang,
  triggerProps,
  positionerProps,
  ...rootProps
}: SelectProps) {
  const { className: positionerClassName, ...positioner } = positionerProps ?? {};

  return (
    <BaseSelect.Root {...rootProps} items={options}>
      {label ? <BaseSelect.Label render={<Label />}>{label}</BaseSelect.Label> : null}
      <BaseSelect.Trigger
        {...triggerProps}
        className={cn(
          triggerVariant === "input"
            ? cn(
                inputStyles(),
                "group flex cursor-pointer items-center justify-between gap-2 text-left [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 data-popup-open:border-foreground/25"
              )
            : "group flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
          className
        )}
        aria-label={triggerProps?.["aria-label"] ?? ariaLabel}>
        {leadingIcon}
        <BaseSelect.Value lang={valueLang} />
        <BaseSelect.Icon>{endAdornment ?? <ChevronDown aria-hidden="true" />}</BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner {...positioner} className={cn("z-60", positionerClassName)}>
          <BaseSelect.Popup
            className={cn(
              popupStyles({ placement: "anchored", width: "anchor", padding: "menu" }),
              className
            )}>
            <BaseSelect.List aria-label={typeof label === "string" ? label : ariaLabel}>
              {options.map(({ value, label: optionLabel, lang }) => (
                <BaseSelect.Item
                  key={value}
                  value={value}
                  label={optionLabel}
                  className="data-highlighted:bg-interactive-hover data-highlighted:text-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-selected:bg-selection data-selected:text-selection-foreground data-selected:data-highlighted:bg-selection-hover data-disabled:pointer-events-none data-disabled:opacity-50 flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-sm px-2 text-sm outline-none">
                  <BaseSelect.ItemText lang={lang}>{optionLabel}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
