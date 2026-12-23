import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchGeoapifyPlaceDetails, searchDestinations, searchPlaces } from "./GeoapifyService";

const fetchMock = vi.fn();
const paris = { formatted: "Paris, France", lat: 48.86, lon: 2.35, country_code: "fr", place_id: 12 };

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GEOAPIFY_KEY", "test-key");
  return () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  };
});

describe("searchDestinations", () => {
  it("lists cities before countries, with what a new plan needs", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        results: ["country", "building", "city"].map((result_type) => ({
          ...paris,
          result_type,
          formatted: `${result_type} Paris`,
        })),
      })
    );

    const places = await searchDestinations("Paris");

    expect(places.map(({ name }) => name)).toEqual(["city Paris", "country Paris"]);
    expect(places[0]).toMatchObject({ latitude: 48.86, longitude: 2.35, country: "fr", placeId: "12" });
  });
});

describe("searchPlaces", () => {
  it("favors places near the destination, even on the equator", async () => {
    fetchMock.mockResolvedValue(Response.json({ results: [] }));
    await searchPlaces("museum", { latitude: 0, longitude: 2.3522 });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get("bias")).toBe("proximity:2.3522,0");
  });

  it("leaves out places without coordinates and copes with an empty answer", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ results: [{ name: "Nowhere" }, { ...paris, name: "Louvre" }] })
    );
    expect((await searchPlaces("museum")).map(({ name }) => name)).toEqual(["Louvre"]);
    fetchMock.mockResolvedValueOnce(Response.json({}));
    expect(await searchPlaces("museum")).toEqual([]);
  });

  it("reports the status of a refused request", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 429 }));
    await expect(searchPlaces("museum")).rejects.toThrow("v1/geocode/search: HTTP 429");
  });
});

describe("fetchGeoapifyPlaceDetails", () => {
  it("reads the address and the Wikidata entity", async () => {
    const properties = { ...paris, wiki_and_media: { wikidata: "Q90" } };
    fetchMock.mockResolvedValue(Response.json({ features: [{ properties }] }));
    await expect(fetchGeoapifyPlaceDetails("place-123")).resolves.toEqual({
      formatted: "Paris, France",
      wikidataId: "Q90",
    });
  });

  it("reports an unknown place", async () => {
    fetchMock.mockResolvedValue(Response.json({ features: [] }));
    await expect(fetchGeoapifyPlaceDetails("nonexistent")).rejects.toThrow("no place for nonexistent");
  });
});
