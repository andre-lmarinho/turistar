import type { ComponentProps } from "react";

import { SignupForm } from "./components/SignupForm";
import { SignupShowcase } from "./components/SignupShowcase/SignupShowcase";

export function SignupView(props: ComponentProps<typeof SignupForm>) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="grid min-h-dvh outline-none lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <SignupForm {...props} />
      <SignupShowcase />
    </main>
  );
}
