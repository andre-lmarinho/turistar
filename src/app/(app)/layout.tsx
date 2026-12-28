import type { ReactNode } from "react";

import { AppBar } from "@/modules/shell/components/AppBar";

export default function WebAppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AppBar />
      {children}
    </>
  );
}
