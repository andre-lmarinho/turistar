import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { forgetTrips, keepTrip } from "./offlineTrip";

const postMessage = vi.fn();
const register = vi.fn();
const deleteCache = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  register.mockResolvedValue({});
  deleteCache.mockResolvedValue(true);
  vi.stubGlobal("caches", { keys: async () => ["trip"], delete: deleteCache });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { register, ready: Promise.resolve({ active: { postMessage } }) },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
  window.localStorage.clear();
});

it("asks the service worker to keep the page of the trip", async () => {
  vi.stubEnv("NODE_ENV", "production");
  await keepTrip("p1");
  expect(register).toHaveBeenCalledWith("/sw.js");
  expect(postMessage).toHaveBeenCalledWith({ keep: "/p/p1" });
});

it("goes on when the browser refuses the service worker", async () => {
  vi.stubEnv("NODE_ENV", "production");
  register.mockRejectedValue(new Error("SecurityError"));
  await expect(keepTrip("p1")).resolves.toBeUndefined();
});

it("keeps nothing in development", async () => {
  await keepTrip("p1");
  expect(register).not.toHaveBeenCalled();
});

it("forgets the trips and leaves the other settings of this browser", async () => {
  window.localStorage.setItem("turistar.trip.p1.me", "{}");
  window.localStorage.setItem("theme", "dark");
  await forgetTrips();
  expect(deleteCache).toHaveBeenCalledWith("trip");
  expect(Object.keys(window.localStorage)).toEqual(["theme"]);
});
