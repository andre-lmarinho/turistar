import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://turistar.test";
const source = readFileSync("public/sw.js", "utf8");
const code = '<script src="/_next/static/a.js"></script>';

type Reply = { status?: number; type?: string; redirected?: boolean; body?: string };

/** A response as the browser gives it. A redirect that a navigation has to follow has status 0. */
function reply({ status = 200, body = "", ...rest }: Reply = {}) {
  const response = { status, ok: status >= 200 && status < 300, redirected: false, body, ...rest };
  return { ...response, clone: () => ({ text: async () => body }) };
}

function startWorker(network: (request: unknown) => Promise<unknown>) {
  const stores = new Map<string, Map<string, unknown>>();
  const absolute = (request: string | { url: string }) =>
    new URL(typeof request === "string" ? request : request.url, ORIGIN).href;
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, unknown>();
    stores.set(name, store);
    return {
      keys: async () => [...store.keys()].map((url) => ({ url })),
      match: async (request: string) => store.get(absolute(request)),
      put: async (request: string, response: unknown) => void store.set(absolute(request), response),
    };
  };
  const caches = {
    open,
    delete: async (name: string) => stores.delete(name),
    match: async (request: string | { url: string }) => stores.get("trip")?.get(absolute(request)),
  };
  // biome-ignore lint/suspicious/noExplicitAny: stands in for the events of a service worker.
  const listeners: Record<string, (event: any) => void> = {};
  const self = {
    location: { origin: ORIGIN },
    // biome-ignore lint/suspicious/noExplicitAny: the same.
    addEventListener: (type: string, listener: (event: any) => void) => {
      listeners[type] = listener;
    },
  };
  const Response = { redirect: (url: string) => ({ redirect: url }) };
  new Function("self", "caches", "fetch", "Response", source)(self, caches, network, Response);

  return {
    kept: () => [...(stores.get("trip")?.keys() ?? [])].map((url) => url.replace(ORIGIN, "")).sort(),
    keep: async (path: string) => {
      let work: unknown;
      listeners.message({ data: { keep: path }, waitUntil: (promise: unknown) => (work = promise) });
      await work;
    },
    open: (path: string) => {
      let page: unknown;
      const request = { url: ORIGIN + path, method: "GET", mode: "navigate" };
      listeners.fetch({ request, respondWith: (promise: unknown) => (page = promise) });
      return page;
    },
  };
}

const network = vi.fn<(request: unknown) => Promise<unknown>>();
let worker: ReturnType<typeof startWorker>;

beforeEach(async () => {
  network.mockReset().mockImplementation(async () => reply({ body: code }));
  worker = startWorker(network);
  await worker.keep("/p/rome");
});
afterEach(() => vi.useRealTimers());

it("keeps the page with its code, and replaces it with the next trip", async () => {
  expect(worker.kept()).toEqual(["/_next/static/a.js", "/p/rome"]);
  await worker.keep("/p/lisbon");
  expect(worker.kept()).toEqual(["/_next/static/a.js", "/p/lisbon"]);
});

it("keeps the page when an address in it is not a file", async () => {
  const body = `${code}<script>"/_next/static/"</script><link href="/_next/static/b.css?dpl=1">`;
  network.mockImplementation(async (url) => reply(url === "/_next/static/" ? { status: 404 } : { body }));
  await worker.keep("/p/rome");
  expect(worker.kept()).toEqual(["/_next/static/a.js", "/_next/static/b.css?dpl=1", "/p/rome"]);
});

it("keeps the old copy when the new one cannot be read", async () => {
  network.mockRejectedValue(new Error("offline"));
  await worker.keep("/p/lisbon");
  network.mockReset().mockResolvedValue(reply({ status: 503 }));
  await worker.keep("/p/lisbon");
  expect(worker.kept()).toContain("/p/rome");
});

it.each([{ status: 404 }, { redirected: true }])(
  "forgets a trip that is not open anymore (%j)",
  async (to) => {
    network.mockResolvedValue(reply(to));
    await worker.keep("/p/rome");
    expect(worker.kept()).toEqual([]);
  }
);

describe("opening a page", () => {
  it("prefers the network", async () => {
    const page = reply({ body: "fresh" });
    network.mockResolvedValue(page);
    expect(await worker.open("/p/rome")).toBe(page);
  });

  it("shows the trip without internet, also from other addresses", async () => {
    network.mockRejectedValue(new Error("offline"));
    expect(await worker.open("/p/rome")).toMatchObject({ body: code });
    expect(await worker.open("/p/rome?joined=1")).toMatchObject({ body: code });
    expect(await worker.open("/u/ana")).toEqual({ redirect: `${ORIGIN}/p/rome` });
  });

  it("shows the trip when the server fails or takes too long", async () => {
    network.mockResolvedValue(reply({ status: 500 }));
    expect(await worker.open("/p/rome")).toMatchObject({ body: code });

    vi.useFakeTimers();
    network.mockReturnValue(new Promise(() => {}));
    const page = worker.open("/p/rome");
    await vi.advanceTimersByTimeAsync(4000);
    expect(await page).toMatchObject({ body: code });
  });

  it("follows the network and forgets the trip when the person has no access", async () => {
    const toLogin = reply({ status: 0, type: "opaqueredirect" });
    network.mockResolvedValue(toLogin);
    expect(await worker.open("/p/rome")).toBe(toLogin);
    expect(worker.kept()).toEqual([]);
  });

  it("leaves the browser alone when there is no trip", async () => {
    network.mockResolvedValue(reply({ status: 404 }));
    await worker.keep("/p/rome");
    network.mockRejectedValue(new Error("offline"));
    await expect(worker.open("/u/ana")).rejects.toThrow("offline");
  });
});
