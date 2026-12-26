import type { ComponentProps } from "react";

import { cn } from "@/ui/utils/cn";

export const labelStyles = "text-foreground mb-2 block text-sm/5 font-medium";

export function Label(props: ComponentProps<"label">) {
  const { className, htmlFor, children, ...restProps } = props;

  return (
    <label {...restProps} htmlFor={htmlFor} className={cn(labelStyles, className)}>
      {children}
    </label>
  );
}
