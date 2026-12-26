process.env.TZ = "UTC";
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54321";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "anon";
process.env.GEOAPIFY_KEY = process.env.GEOAPIFY_KEY ?? "test-key";

import "@testing-library/jest-dom/vitest";
import type React from "react";
import { createElement } from "react";
import { resetTRPCMocks } from "./tests/utils/trpc";

afterEach(resetTRPCMocks);

function createSupabaseClientMock() {
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn(() => ({ unsubscribe: vi.fn().mockResolvedValue({ error: null }) })),
  };

  return {
    channel: vi.fn(() => channel),
    storage: {
      from: () => ({
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://photos.example.test/${path}` } }),
      }),
    },
  };
}

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

(globalThis as unknown as { ResizeObserver: typeof ResizeObserverMock }).ResizeObserver = ResizeObserverMock;
Element.prototype.scrollIntoView = vi.fn();

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...props
  }: { href?: unknown; children?: React.ReactNode } & Record<string, unknown>) => (
    <a href={typeof href === "string" ? href : "#"} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  __esModule: true,
  default: ({ fill: _fill, ...props }: Record<string, unknown>) => createElement("img", props),
}));

vi.mock("@supabase/ssr", () => ({
  createBrowserClient: () => createSupabaseClientMock(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
}));

vi.mock("@testing-library/react", async () => {
  const actual: typeof import("@testing-library/react") = await vi.importActual("@testing-library/react");
  const { createTRPCWrapper } =
    await vi.importActual<typeof import("./tests/utils/trpc")>("./tests/utils/trpc");

  return {
    ...actual,
    render: (ui: React.ReactElement, options?: Parameters<typeof actual.render>[1]) =>
      actual.render(ui, { wrapper: createTRPCWrapper().wrapper, ...options }),
    renderHook: <T,>(fn: () => T, options?: Parameters<typeof actual.renderHook>[1]) =>
      actual.renderHook(fn, { wrapper: createTRPCWrapper().wrapper, ...options }),
  };
});
