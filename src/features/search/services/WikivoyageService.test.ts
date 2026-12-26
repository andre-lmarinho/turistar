import { beforeEach, expect, it, vi } from "vitest";

import { listGuidePlaces } from "./WikivoyageService";

const fetchMock = vi.fn();
const london = { latitude: 51.5, longitude: -0.12 };

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  return () => vi.unstubAllGlobals();
});

it("reads all the guides of the area, and keeps the ones that arrive when a request fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  fetchMock.mockImplementation(async (address: string) => {
    const offset = new URL(address).searchParams.get("gsroffset");
    if (offset === "30") return new Response(null, { status: 429 });
    const content = `{{see | name=Museum ${offset} | lat=51.5 | long=-0.12 }}`;
    return Response.json({ query: { pages: [{ index: 1, revisions: [{ slots: { main: { content } } }] }] } });
  });

  const places = await listGuidePlaces(london, 15);
  expect(places.map(({ name }) => name)).toEqual(["Museum 0", "Museum 15"]);
  expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get("gsrsearch")).toBe("nearcoord:15km,51.5,-0.12");
});
