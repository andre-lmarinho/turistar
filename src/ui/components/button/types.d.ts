import type { Button as BaseButton } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";
import type * as icons from "../display/lucide-icons";
import type { Tooltip } from "../overlays/Tooltip";
import type { buttonStyles } from "./buttonStyles";

export type ButtonProps = React.ComponentProps<typeof BaseButton> &
  VariantProps<typeof buttonStyles> & {
    icon?: keyof typeof icons;
    iconClassName?: string;
    loading?: boolean;
  };

export type IconButtonProps = Omit<ButtonProps, "aria-label" | "children" | "className" | "typography"> & {
  icon: keyof typeof icons;
  label: string;
  tooltip?: string;
  position?: React.ComponentProps<typeof Tooltip>["position"];
  className?: string;
};
