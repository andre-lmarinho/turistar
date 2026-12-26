import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchWikidataImage, fetchWikidataNames } from "./WikidataService";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  return () => vi.unstubAllGlobals();
});

const entityWith = (claims: unknown) => Response.json({ entities: { Q123: { claims } } });
const imageClaim = (value: string) => ({ mainsnak: { datavalue: { value } } });

describe("fetchWikidataImage", () => {
  it("builds the address of the first image, with its name encoded", async () => {
    fetchMock.mockResolvedValue(
      entityWith({ P18: [imageClaim("Eiffel Tower.jpg"), imageClaim("Second Image.jpg")] })
    );

    await expect(fetchWikidataImage("Q123")).resolves.toBe(
      "https://commons.wikimedia.org/wiki/Special:FilePath/Eiffel%20Tower.jpg?width=400"
    );
    expect(fetchMock.mock.calls[0][0]).toBe("https://www.wikidata.org/wiki/Special:EntityData/Q123.json");
  });

  it.each([{}, null, undefined])("finds no image when the claims are %j", async (claims) => {
    fetchMock.mockResolvedValue(entityWith(claims));
    await expect(fetchWikidataImage("Q123")).resolves.toBeUndefined();
  });

  it("goes without an image when Wikidata is unavailable", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(fetchWikidataImage("Q123")).resolves.toBeUndefined();
    fetchMock.mockRejectedValueOnce(new Error("Network error"));
    await expect(fetchWikidataImage("Q123")).resolves.toBeUndefined();
  });
});

describe("fetchWikidataNames", () => {
  it("gives the names that exist in the language", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        entities: { Q7: { labels: { pt: { value: "Praia de Botafogo" } } }, Q8: { labels: {} } },
      })
    );
    await expect(fetchWikidataNames(["Q7", "Q8"], "pt")).resolves.toEqual(
      new Map([["Q7", "Praia de Botafogo"]])
    );
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get("ids")).toBe("Q7|Q8");
  });

  it("gives no names during an outage, and asks nothing without entities", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchMock.mockResolvedValue(new Response(null, { status: 429 }));
    await expect(fetchWikidataNames(["Q7"], "pt")).resolves.toEqual(new Map());
    await expect(fetchWikidataNames([], "pt")).resolves.toEqual(new Map());
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
