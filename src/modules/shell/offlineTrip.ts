import { clearLocalCopies } from "@/features/events/lib/localCopy";
import { planPath } from "@/lib/urls/paths";

/** Asks the service worker to keep the page of a trip. It keeps one trip at a time. */
export async function keepTrip(planId: string): Promise<void> {
  // In development the code changes all the time, and a kept page would run old code.
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js");
    const { active } = await navigator.serviceWorker.ready;
    active?.postMessage({ keep: planPath(planId) });
  } catch {
    // The trip still works online.
  }
}

/** Removes every trip from this device, so the next person in this browser does not find them. */
export async function forgetTrips(): Promise<void> {
  clearLocalCopies();
  // Browsers offer the cache only on secure pages, and only the service worker writes to it.
  if (!("caches" in window)) return;
  try {
    for (const name of await caches.keys()) await caches.delete(name);
  } catch {
    // Signing out goes on.
  }
}
