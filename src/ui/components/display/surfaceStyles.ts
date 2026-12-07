import { cva } from "class-variance-authority";
import { buttonStyles } from "../button/buttonStyles";

export const surfaceStyles = cva("rounded-xl bg-card text-card-foreground", {
  variants: {
    frame: {
      bordered: "border border-border",
      borderless: "",
    },
    elevation: {
      flat: "shadow-none",
      raised: "shadow-sm",
      floating: "shadow-lg",
    },
    interactive: {
      true: buttonStyles({ layout: "none", typography: "none", variant: "ghost" }),
      false: "",
    },
  },
  defaultVariants: {
    frame: "bordered",
    elevation: "flat",
    interactive: false,
  },
});
