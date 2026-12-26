import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

import { GET } from "./route";

const mocks = vi.hoisted(() => ({ getViewer: vi.fn(), listHighlights: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "pt-BR" }));
vi.mock("@/features/auth/lib/session", () => ({ getViewer: mocks.getViewer }));
vi.mock("@/features/search/services/listHighlights", () => ({ listHighlights: mocks.listHighlights }));

const get = (query: string) => GET(new NextRequest(`https://example.com/api/places/highlights${query}`));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getViewer.mockResolvedValue({ id: "viewer-1" });
});

it("suggests places only to signed-in visitors", async () => {
  mocks.getViewer.mockResolvedValue(null);
  expect((await get("?lat=0&lon=12.48")).status).toBe(401);
  expect(mocks.listHighlights).not.toHaveBeenCalled();
});

it("suggests places in the language of the visitor", async () => {
  const highlights = { see: [], do: [], eat: [] };
  mocks.listHighlights.mockResolvedValue(highlights);
  await expect((await get("?lat=0&lon=12.48")).json()).resolves.toEqual(highlights);
  expect(mocks.listHighlights).toHaveBeenCalledWith("pt", { latitude: 0, longitude: 12.48 });
});

it("requires a destination", async () => {
  expect((await get("?lat=41.9")).status).toBe(400);
});

it("reports a failure", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.listHighlights.mockRejectedValue(new Error("failed"));
  expect((await get("?lat=0&lon=12.48")).status).toBe(500);
});
