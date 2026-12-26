import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  getViewer: vi.fn(),
  fetchGeoapifyPlaceDetails: vi.fn(),
  fetchAddress: vi.fn(),
  fetchWikidataImage: vi.fn(),
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "pt-BR" }));
vi.mock("@/features/auth/lib/session", () => ({ getViewer: mocks.getViewer }));
vi.mock("@/features/search/services/GeoapifyService", () => ({
  fetchAddress: mocks.fetchAddress,
  fetchGeoapifyPlaceDetails: mocks.fetchGeoapifyPlaceDetails,
}));
vi.mock("@/features/search/services/WikidataService", () => ({
  fetchWikidataImage: mocks.fetchWikidataImage,
}));

const get = (query: string) => GET(new NextRequest(`https://example.com/api/places/details${query}`));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getViewer.mockResolvedValue({ id: "viewer-1" });
});

describe("GET /api/places/details", () => {
  it("loads details only for signed-in visitors", async () => {
    mocks.getViewer.mockResolvedValue(null);
    expect((await get("?placeId=pid")).status).toBe(401);
    expect(mocks.fetchGeoapifyPlaceDetails).not.toHaveBeenCalled();
  });

  it("requires a place", async () => {
    expect((await get("")).status).toBe(400);
  });

  it("combines the place with its picture", async () => {
    mocks.fetchGeoapifyPlaceDetails.mockResolvedValue({
      formatted: "Forte de Monte Serrat",
      wikidataId: "Q1",
    });
    mocks.fetchWikidataImage.mockResolvedValue("https://image.jpg");
    const response = await get("?placeId=pid");
    expect(mocks.fetchWikidataImage).toHaveBeenCalledWith("Q1");
    await expect(response.json()).resolves.toEqual({
      address: "Forte de Monte Serrat",
      imageUrl: "https://image.jpg",
    });
  });

  it("returns a place that has no Wikidata entity", async () => {
    mocks.fetchGeoapifyPlaceDetails.mockResolvedValue({ formatted: "Forte de Monte Serrat" });
    await expect((await get("?placeId=pid")).json()).resolves.toEqual({ address: "Forte de Monte Serrat" });
    expect(mocks.fetchWikidataImage).not.toHaveBeenCalled();
  });

  it("finds the address of a place that has only coordinates", async () => {
    mocks.fetchAddress.mockResolvedValue("Piazza di Trevi, Roma");
    await expect((await get("?lat=41.9&lon=12.48")).json()).resolves.toEqual({
      address: "Piazza di Trevi, Roma",
    });
    expect(mocks.fetchAddress).toHaveBeenCalledWith({ latitude: 41.9, longitude: 12.48 }, "pt");
  });

  it("reports a failed lookup", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.fetchGeoapifyPlaceDetails.mockRejectedValue(new Error("failed"));
    expect((await get("?placeId=pid")).status).toBe(500);
  });
});
