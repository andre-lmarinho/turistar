import { cva } from "class-variance-authority";
import { ghostStyles, interactionStyles } from "../button/buttonStyles";

export const surfaceStyles = cva("rounded-xl border border-border bg-card text-card-foreground", {
  variants: {
    elevation: {
      flat: "shadow-none",
      raised: "shadow-sm",
      floating: "shadow-lg",
    },
    interactive: {
      true: [interactionStyles, ghostStyles],
      false: "",
    },
  },
  defaultVariants: {
    elevation: "flat",
    interactive: false,
  },
});
