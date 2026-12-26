import { beforeEach, expect, it, vi } from "vitest";

import type { AutocompletePlace } from "../types";
import { searchPlaces } from "./searchPlaces";

const mocks = vi.hoisted(() => ({
  searchWikipedia: vi.fn(),
  searchNearby: vi.fn(),
  searchWorldwide: vi.fn(),
  listNearby: vi.fn(),
}));
vi.mock("./WikipediaService", () => ({ searchWikipedia: mocks.searchWikipedia }));
vi.mock("./GeoapifyService", () => mocks);

const rome = { latitude: 41.8933, longitude: 12.4829 };
const place = (name: string, more: Partial<AutocompletePlace> = {}): AutocompletePlace => ({
  name,
  ...rome,
  ...more,
});
const names = async (text: string) => (await searchPlaces(text, "pt", rome)).map(({ name }) => name);

beforeEach(() => {
  vi.resetAllMocks();
  for (const source of Object.values(mocks)) source.mockResolvedValue([]);
});

it("finds a place by the words of its name and address, before one that shares only some", async () => {
  mocks.searchNearby.mockResolvedValue([
    place("Via Alesia, 29"),
    place("Largo Enzo Fioritto, 29"),
    place("Da Enzo", { formatted: "Da Enzo, Via dei Vascellari, 29, Roma" }),
  ]);
  expect(await names("Da Enzo al 29")).toEqual(["Da Enzo", "Largo Enzo Fioritto, 29"]);
  expect(mocks.searchWorldwide).not.toHaveBeenCalled();
});

it("puts the same name first, and ignores the kind in front of it", async () => {
  mocks.searchNearby.mockResolvedValue([place("Neiguinho Mocoto"), place("Mocotó")]);
  expect(await names("mocoto")).toEqual(["Mocotó", "Neiguinho Mocoto"]);
  expect(await names("Restaurante Mocotó")).toEqual(["Mocotó", "Neiguinho Mocoto"]);
});

it("shows once a place that both sources know, with the photo of one and the address of the other", async () => {
  mocks.searchWikipedia.mockResolvedValue([
    place("Coliseu", { imageUrl: "photo.jpg", summary: "monumento" }),
  ]);
  mocks.searchNearby.mockResolvedValue([place("Coliseu", { placeId: "1", area: "Celio" })]);
  await expect(searchPlaces("coli", "pt", rome)).resolves.toEqual([
    place("Coliseu", { imageUrl: "photo.jpg", summary: "monumento", placeId: "1", area: "Celio" }),
  ]);
});

it("keeps places of the same name in different neighborhoods", async () => {
  mocks.searchNearby.mockResolvedValue([
    place("Via Roma", { area: "Ostia" }),
    place("Via Roma", { area: "Ostia", latitude: 41.7 }),
    place("Via Roma", { area: "Tivoli", latitude: 41.96 }),
  ]);
  expect(await names("via roma")).toHaveLength(2);
});

it("keeps two shops of a chain in the same neighborhood", async () => {
  mocks.searchNearby.mockResolvedValue([
    place("Venchi", { kind: "cafe", area: "Trevi" }),
    place("Venchi", { kind: "cafe", area: "Trevi", latitude: 41.9 }),
  ]);
  expect(await names("venchi")).toHaveLength(2);
});

it("searches the world only when nothing near matches", async () => {
  mocks.searchNearby.mockResolvedValue([place("Museo Civiltà Contadina")]);
  mocks.searchWorldwide.mockResolvedValue([place("Museu do Louvre", { area: "Paris, França" })]);
  expect(await names("Museu do Louvre")).toEqual(["Museu do Louvre"]);
});

it("falls back to what the sources understood when no name matches", async () => {
  mocks.searchNearby.mockResolvedValue([place("Colosseo")]);
  expect(await names("Colisseu")).toEqual(["Colosseo"]);
});

it("lists places of a kind, with the well-known ones first", async () => {
  mocks.searchWikipedia.mockResolvedValue([
    place("Palazzo Colonna"),
    place("Museus Vaticanos"),
    place("Ara Pacis", { summary: "museu em Roma" }),
  ]);
  mocks.listNearby.mockResolvedValue([place("Musei Capitolini", { kind: "museum" })]);
  expect(await names("Museus")).toEqual(["Museus Vaticanos", "Ara Pacis", "Musei Capitolini"]);
  expect(mocks.listNearby).toHaveBeenCalledWith("entertainment.museum", "pt", rome);
});

it("searches a kind by name when the trip has no coordinates", async () => {
  mocks.searchWorldwide.mockResolvedValue([place("Museu do Louvre")]);
  await expect(searchPlaces("museu", "pt")).resolves.toHaveLength(1);
  expect(mocks.listNearby).not.toHaveBeenCalled();
});
