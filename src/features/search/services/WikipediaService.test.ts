import { beforeEach, expect, it, vi } from "vitest";

import { searchWikipedia } from "./WikipediaService";

const fetchMock = vi.fn();
const rome = { latitude: 41.8933, longitude: 12.4829 };

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  return () => vi.unstubAllGlobals();
});

it("searches the titles near the destination, and says who is asking", async () => {
  fetchMock.mockResolvedValue(Response.json({}));
  await expect(searchWikipedia("Torre de Belém (Li", "pt", rome)).resolves.toEqual([]);

  const [address, options] = fetchMock.mock.calls[0];
  const url = new URL(address);
  expect(url.hostname).toBe("pt.wikipedia.org");
  expect(url.searchParams.get("gsrsearch")).toBe(
    "intitle:torre intitle:belem intitle:li* nearcoord:40km,41.8933,12.4829"
  );
  expect(options.headers["User-Agent"]).toMatch(/\(https?:\/\/.+\)$/);
});

it("reads the places in the order of the search, without the city that tells two articles apart", async () => {
  const position = { coordinates: [{ lat: 41.89, lon: 12.47 }] };
  const picture = (project: string) => ({
    pageimage: "Pantheon_front.jpg",
    thumbnail: { source: `https://upload.wikimedia.org/wikipedia/${project}/thumb/a/ab/Pantheon_front.jpg` },
  });
  fetchMock.mockResolvedValue(
    Response.json({
      query: {
        pages: [
          { index: 3, title: "Logotipo", ...position, ...picture("pt") },
          { index: 2, title: "Panteão" },
          {
            index: 1,
            title: "Panteão (Roma)",
            description: "Edifício romano",
            ...position,
            ...picture("commons"),
          },
        ],
      },
    })
  );

  await expect(searchWikipedia("panteão", "pt")).resolves.toEqual([
    {
      name: "Panteão",
      summary: "Edifício romano",
      latitude: 41.89,
      longitude: 12.47,
      imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Pantheon_front.jpg?width=400",
    },
    { name: "Logotipo", latitude: 41.89, longitude: 12.47 },
  ]);
});

it("does not search without a word", async () => {
  await expect(searchWikipedia("!!!", "pt", rome)).resolves.toEqual([]);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("gives no places when Wikipedia refuses the request", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  fetchMock.mockResolvedValue(new Response(null, { status: 429 }));
  await expect(searchWikipedia("museu", "pt")).resolves.toEqual([]);
  expect(log).toHaveBeenCalledOnce();
});
