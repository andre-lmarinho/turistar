import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/ui/utils/cn";

/** Decorative: the caller announces the loading state. */
export function Spinner({ className, ...props }: ComponentPropsWithoutRef<"span">) {
  return (
    <span
      {...props}
      aria-hidden="true"
      className={cn(
        "border-current motion-reduce:animate-none inline-block size-5 shrink-0 animate-spin rounded-full border-2 border-t-transparent",
        className
      )}
    />
  );
}
