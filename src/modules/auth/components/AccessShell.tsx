import type { ReactNode } from "react";
import { LanguageSelect } from "@/modules/auth/components/LanguageSelect";
import { Logo } from "@/ui/components/logo/Logo";
import styles from "./AccessShell.module.css";

type AccessShellProps = {
  title: string;
  footer: ReactNode;
  children: ReactNode;
};

// Endpoints use the same Equal Earth projection as the country outlines.
const routes = [
  { from: [329, 91], to: [500, 61], arc: "Q405 12" }, // New York → London
  { from: [834, 108], to: [865, 346], arc: "Q926 205" }, // Tokyo → Sydney
  { from: [479, 98], to: [391, 310], arc: "Q380 164" }, // Lisbon → Rio
];

export function AccessShell({ title, footer, children }: AccessShellProps) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="outline-none relative isolate grid min-h-dvh place-items-center px-4 py-20">
      <svg
        aria-hidden="true"
        viewBox="0 0 1000 460"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 -z-10 size-full text-foreground/40">
        <defs>
          <mask id="auth-land" maskUnits="userSpaceOnUse" style={{ maskType: "alpha" }}>
            <image href="/data/world-outline.svg" width="1000" height="460" />
          </mask>
        </defs>
        <rect width="1000" height="460" mask="url(#auth-land)" fill="currentColor" opacity=".4" />
        <g className={styles.routes}>
          {routes.map(({ from, to, arc }) => (
            <g key={arc} fill="currentColor">
              <circle cx={from[0]} cy={from[1]} r="2" />
              <path
                pathLength="1"
                d={`M${from} ${arc} ${to}`}
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
              />
              <circle cx={to[0]} cy={to[1]} r="2" />
            </g>
          ))}
        </g>
      </svg>
      <LanguageSelect />
      <div className="w-full max-w-md overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="px-6 py-9 sm:px-10">
          <header className="mb-7 text-center">
            <Logo href="/" />
            <h1 className="mt-2 text-base font-medium text-muted-foreground">{title}</h1>
          </header>
          {children}
        </div>
        <p className="border-t bg-muted px-6 py-5 text-center text-sm">{footer}</p>
      </div>
    </main>
  );
}
