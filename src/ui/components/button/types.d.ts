import type { Button as BaseButton } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";

import type { buttonStyles } from "./buttonStyles";

export type ButtonProps = React.ComponentProps<typeof BaseButton> & VariantProps<typeof buttonStyles>;
