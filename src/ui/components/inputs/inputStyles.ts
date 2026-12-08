import { cva } from "class-variance-authority";

export const inputStyles = cva(
  [
    // Layout
    "w-full rounded-md border",

    // Surface and border
    "border-border bg-input-background",

    // Text
    "text-foreground placeholder:text-muted-foreground",

    // Interaction states
    "enabled:hover:border-foreground/25 focus:border-foreground/25",
    "focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ring",
    "aria-invalid:border-destructive-text enabled:aria-invalid:hover:border-destructive-text aria-invalid:focus:border-destructive-text",
    "disabled:border-border disabled:bg-input-disabled-background disabled:cursor-not-allowed",

    // Transition
    "motion-safe:transition-colors",
  ],
  {
    variants: {
      size: {
        md: "h-8.5 px-2 text-base",
      },
    },
    defaultVariants: {
      size: "md",
    },
  }
);
