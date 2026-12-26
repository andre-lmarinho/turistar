"use client";

import { useBrowserValue } from "@/ui/utils/useBrowserValue";

const readConnection = () => (navigator.onLine ? "online" : "offline");

const watchConnection = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

/** Whether the device has no connection. It stays false when a connected network has no internet. */
export function useOffline(): boolean {
  return useBrowserValue(readConnection, watchConnection) === "offline";
}
