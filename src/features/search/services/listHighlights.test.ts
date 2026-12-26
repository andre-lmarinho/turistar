import { beforeEach, expect, it, vi } from "vitest";

import type { GuideListing } from "../lib/guideListings";
import { listHighlights } from "./listHighlights";
import type { KnownPlace } from "./WikipediaService";

const mocks = vi.hoisted(() => ({
  listGuidePlaces: vi.fn(),
  listWellKnown: vi.fn(),
  listNearby: vi.fn(),
  fetchWikidataNames: vi.fn(),
}));
vi.mock("./WikivoyageService", () => mocks);
vi.mock("./WikipediaService", () => mocks);
vi.mock("./GeoapifyService", () => mocks);
vi.mock("./WikidataService", () => mocks);

const rio = { latitude: -22.911, longitude: -43.2094 };
/** A point some meters north of the destination. */
const north = (meters: number) => ({ ...rio, latitude: rio.latitude + meters / 111_000 });
const listing = (name: string, meters: number, more: Partial<GuideListing> = {}): GuideListing => ({
  group: "see",
  name,
  ...north(meters),
  ...more,
});
const article = (wikidataId: string, titles: string[], meters: number): KnownPlace => ({
  wikidataId,
  titles,
  place: { name: titles[0], ...north(meters), imageUrl: `${wikidataId}.jpg` },
});
const names = async () => {
  const { see, do: toDo, eat } = await listHighlights("pt", rio);
  return [see, toDo, eat].map((places) => places.map(({ name }) => name));
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.listGuidePlaces.mockResolvedValue([]);
  mocks.listWellKnown.mockResolvedValue([]);
  mocks.listNearby.mockResolvedValue([]);
  mocks.fetchWikidataNames.mockResolvedValue(new Map());
});

it("shows the places of the guide that are famous first, then the others from near to far", async () => {
  mocks.listGuidePlaces.mockResolvedValue([
    listing("Far museum", 9000),
    listing("Close museum", 500),
    listing("Museum in another city", 20_000),
    listing("Sugar Loaf Mountain", 6000, { wikidataId: "Q1" }),
    listing("Museum without a position", 0, { latitude: undefined, longitude: undefined }),
  ]);
  mocks.listWellKnown.mockResolvedValue([
    article("Q2", ["Universidade Federal"], 100),
    article("Q1", ["Pão de Açúcar", "Sugarloaf Mountain"], 6000),
    article("Q3", ["Museu do Índio"], 200),
  ]);

  expect((await names())[0]).toEqual(["Pão de Açúcar", "Close museum", "Far museum", "Museu do Índio"]);
});

it("finds the article of a guide entry by its name in English and its position", async () => {
  mocks.listGuidePlaces.mockResolvedValue([
    listing("Christ the Redeemer Statue (Corcovado peak)", 3000, { wikidataId: "Q506938" }),
    listing("Sushi Leblon", 5000, { group: "eat" }),
  ]);
  mocks.listWellKnown.mockResolvedValue([
    article("Q79961", ["Cristo Redentor", "Christ the Redeemer"], 3040),
    article("Q5", ["Leblon", "Leblon"], 5010),
    article("Q6", ["Redentor", "Christ the Redeemer"], 9000),
  ]);

  await expect(names()).resolves.toEqual([["Cristo Redentor"], [], ["Sushi Leblon"]]);
});

it("translates the names that no article gives", async () => {
  mocks.listGuidePlaces.mockResolvedValue([
    listing("Botafogo Beach", 100, { group: "do", wikidataId: "Q7" }),
    listing("Urca Beach", 200, { group: "do" }),
  ]);
  mocks.fetchWikidataNames.mockResolvedValue(new Map([["Q7", "Praia de Botafogo"]]));

  expect((await names())[1]).toEqual(["Praia de Botafogo", "Urca Beach"]);
  expect(mocks.fetchWikidataNames).toHaveBeenCalledWith(["Q7"], "pt");
});

it("adds the closest places only to a group with few, and shows each place once", async () => {
  mocks.listGuidePlaces.mockResolvedValue([
    ...[1, 2, 3, 4, 5, 6].map((index) => listing(`Museum ${index}`, index * 100)),
    listing("Praia Grande", 700),
  ]);
  mocks.listNearby.mockResolvedValue([
    { name: "Praia Grande", ...north(1500) },
    { name: "Praia do Forno", ...north(1600) },
  ]);

  const [see, toDo] = await names();
  expect(see).toHaveLength(7);
  expect(toDo).toEqual(["Praia do Forno"]);
  expect(mocks.listNearby).toHaveBeenCalledTimes(2);
});

it("still suggests the places of the guide when the closest ones cannot be found", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.listGuidePlaces.mockResolvedValue([listing("Museum", 100)]);
  mocks.listNearby.mockRejectedValue(new Error("no credits"));

  await expect(names()).resolves.toEqual([["Museum"], [], []]);
});
