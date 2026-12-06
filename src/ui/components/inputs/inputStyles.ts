import { cva } from "class-variance-authority";

export const inputStyles = cva(
  [
    // Layout
    "w-full rounded-md",

    // Surface and border
    "border border-input bg-background",

    // Text
    "text-foreground placeholder:text-muted-foreground",

    // Interaction states
    "hover:border-primary",
    "focus:border-primary focus:ring-1 focus:ring-ring",
    "aria-invalid:border-destructive",
    "disabled:cursor-not-allowed disabled:bg-muted",

    // Transition
    "transition-colors",
  ],
  {
    variants: {
      size: {
        sm: "h-8 px-2 text-sm",
        md: "h-10 px-3 text-base",
      },
    },
    defaultVariants: {
      size: "md",
    },
  }
);
