import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchAddress,
  fetchGeoapifyPlaceDetails,
  listNearby,
  searchDestinations,
  searchNearby,
  searchWorldwide,
} from "./GeoapifyService";

const fetchMock = vi.fn();
const rome = { latitude: 41.8933, longitude: 12.4829 };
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

const answer = (...results: object[]) => fetchMock.mockResolvedValueOnce(Response.json({ results }));
const requested = () => new URL(fetchMock.mock.calls[0][0]);

describe("searchNearby", () => {
  it("stays in the region of the destination, even on the equator, and answers in the language", async () => {
    answer();
    await searchNearby("museum", "pt", { latitude: 0, longitude: 2.3522 });
    expect(Object.fromEntries(requested().searchParams)).toMatchObject({
      filter: "circle:2.3522,0,40000",
      bias: "proximity:2.3522,0",
      lang: "pt",
    });
  });

  it("says what a place is and where, and leaves out one without coordinates", async () => {
    answer(
      { name: "Nowhere" },
      { ...paris, name: "Chez Paul", category: "catering.restaurant", quarter: "Marais" }
    );
    await expect(searchNearby("paul", "pt", rome)).resolves.toMatchObject([
      { name: "Chez Paul", kind: "restaurant", area: "Marais" },
    ]);
  });

  it("copes with an empty answer and reports the status of a refused request", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}));
    await expect(searchNearby("museum", "en", rome)).resolves.toEqual([]);
    fetchMock.mockResolvedValue(new Response(null, { status: 429 }));
    await expect(searchNearby("museum", "en", rome)).rejects.toThrow("v1/geocode/autocomplete: HTTP 429");
  });
});

it("names the city and the country of a place anywhere in the world", async () => {
  answer({ ...paris, name: "Louvre", category: "entertainment.museum", city: "Paris", country: "França" });
  await expect(searchWorldwide("louvre", "pt")).resolves.toMatchObject([{ area: "Paris, França" }]);
});

it("shows the street of an address", async () => {
  answer({ ...paris, address_line1: "Rue de Rivoli, 1", address_line2: "75001 Paris, França" });
  await expect(searchNearby("rivoli 1", "pt", rome)).resolves.toMatchObject([
    { name: "Rue de Rivoli, 1", area: "75001 Paris, França" },
  ]);
});

it("does not give a point the name of its neighbor", async () => {
  answer({
    ...paris,
    name: "Oceano",
    formatted: "Oceano, Piazza di Trevi",
    address_line2: "Piazza di Trevi",
  });
  await expect(fetchAddress(rome, "pt")).resolves.toBe("Piazza di Trevi");
});

it("lists only named places of a kind", async () => {
  fetchMock.mockResolvedValue(
    Response.json({
      features: [
        { properties: paris },
        { properties: { ...paris, name: "Da Enzo", categories: ["catering", "catering.restaurant"] } },
      ],
    })
  );
  await expect(listNearby("catering.restaurant", "pt", rome)).resolves.toMatchObject([
    { name: "Da Enzo", kind: "restaurant" },
  ]);
  expect(requested().searchParams.get("categories")).toBe("catering.restaurant");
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
