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
    "hover:border-foreground/25 focus:border-foreground/25",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "aria-invalid:border-destructive",
    "disabled:bg-input-disabled-background disabled:cursor-not-allowed",

    // Transition
    "transition-colors",
  ],
  {
    variants: {
      size: {
        md: "h-9 px-2 text-base",
      },
    },
    defaultVariants: {
      size: "md",
    },
  }
);
