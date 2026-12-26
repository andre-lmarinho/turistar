"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Reads something only the browser knows. It is null on the server and in the first render. */
export function useBrowserValue(
  read: () => string,
  subscribe: (onChange: () => void) => () => void = never
): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
