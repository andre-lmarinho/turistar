import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { suggestionsResponse } from "./suggestionsResponse";

const { getViewer } = vi.hoisted(() => ({ getViewer: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/features/auth/lib/session", () => ({ getViewer }));

const search = vi.fn();
const respond = (query: string) =>
  suggestionsResponse(new NextRequest(`https://example.com/api/places/search${query}`), search);

beforeEach(() => {
  vi.resetAllMocks();
  getViewer.mockResolvedValue({ id: "viewer-1" });
  search.mockResolvedValue([]);
});

describe("suggestionsResponse", () => {
  it("searches only for signed-in visitors", async () => {
    getViewer.mockResolvedValue(null);
    expect((await respond("?text=paris")).status).toBe(401);
    expect(search).not.toHaveBeenCalled();
  });

  it.each(["", "?text=%20%20%20", "?text=pa"])("rejects the query %j", async (query) => {
    expect((await respond(query)).status).toBe(400);
    expect(search).not.toHaveBeenCalled();
  });

  it("returns the suggestions near the given coordinates", async () => {
    const results = [{ name: "Paris", latitude: 48.8566, longitude: 2.3522 }];
    search.mockResolvedValue(results);
    const response = await respond("?text=paris&lat=48.8566&lon=0");
    expect(search).toHaveBeenCalledWith("paris", { latitude: 48.8566, longitude: 0 });
    await expect(response.json()).resolves.toEqual({ results });
  });

  it.each(["&lat=not-a-number&lon=Infinity", "&lat=%20&lon=%20", "&lat=48.8"])(
    "ignores unusable coordinates: %s",
    async (coordinates) => {
      await respond(`?text=paris${coordinates}`);
      expect(search).toHaveBeenCalledWith("paris", undefined);
    }
  );

  it("hides the reason of a failed search from the visitor", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    search.mockRejectedValue(new Error("apiKey=secret"));
    const response = await respond("?text=paris");
    expect(response.status).toBe(500);
    await expect(response.text()).resolves.not.toContain("secret");
    expect(log).toHaveBeenCalledOnce();
  });
});
