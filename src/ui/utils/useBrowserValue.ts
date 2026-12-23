"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Reads something only the browser knows. It is null on the server and in the first render. */
export function useBrowserValue(read: () => string): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
