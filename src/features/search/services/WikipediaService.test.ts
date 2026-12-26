import { beforeEach, expect, it, vi } from "vitest";

import { listWellKnown, searchWikipedia } from "./WikipediaService";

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

it("joins the article of a place in both editions, with the name and the best position of the two", async () => {
  const page = (index: number, title: string, id: string, more = {}) => ({
    index,
    title,
    coordinates: [{ lat: 41.89, lon: 12.47 }],
    pageprops: { wikibase_item: id },
    ...more,
  });
  const editions: Record<string, object[]> = {
    "pt.wikipedia.org": [
      page(1, "Roma", "Q1"),
      page(2, "Panteão (Roma)", "Q2", { description: "Edifício romano" }),
      page(3, "Artigo sem código", "", { pageprops: undefined }),
    ],
    "en.wikipedia.org": [
      page(1, "Pantheon, Rome", "Q2", {
        langlinks: [{ title: "Panteão (Roma)" }],
        coordinates: [{ lat: 41.8986, lon: 12.4768 }],
        pageprops: { wikibase_item: "Q2", page_image_free: "Pantheon.jpg" },
      }),
      page(2, "Trevi Fountain", "Q3", { langlinks: [{ title: "Fontana di Trevi" }] }),
      page(3, "Not translated", "Q4"),
    ],
  };
  fetchMock.mockImplementation(async (address: string) =>
    Response.json({ query: { pages: editions[new URL(address).hostname] } })
  );

  const places = await listWellKnown("pt", rome, 15);
  expect(places.map(({ titles }) => titles)).toEqual([
    ["Panteão", "Panteão", "Pantheon, Rome"],
    ["Roma"],
    ["Fontana di Trevi", "Trevi Fountain"],
  ]);
  expect(places[0].place).toMatchObject({
    name: "Panteão",
    summary: "Edifício romano",
    latitude: 41.8986,
    longitude: 12.4768,
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Pantheon.jpg?width=400",
  });
});
