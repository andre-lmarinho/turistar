import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, screen, spyOn, userEvent, within } from "storybook/test";

import type { AutocompletePlace, PlaceSearch } from "../types";
import { PlaceSearchInput } from "./PlaceSearchInput";

type StoryArgs = { source: PlaceSearch; response: () => Promise<Response> };

const places: AutocompletePlace[] = [
  {
    name: "Belém Tower",
    latitude: 38.6916,
    longitude: -9.216,
    placeId: "tower",
    formatted: "Avenida Brasília, Lisbon",
    summary: "16th-century tower",
    area: "Belém",
  },
  {
    name: "Belém Palace",
    latitude: 38.6976,
    longitude: -9.2006,
    placeId: "palace",
    formatted: "Praça Afonso de Albuquerque, Lisbon",
    kind: "museum",
    area: "Belém",
  },
];

function PlaceSearchStory({ source }: Pick<StoryArgs, "source">) {
  const [value, setValue] = useState("");
  return (
    <div className="max-w-sm">
      <PlaceSearchInput
        source={source}
        value={value}
        onChange={(next) => setValue(typeof next === "string" ? next : next.name)}
        aria-label="Place"
        placeholder="Search for a place or address"
      />
    </div>
  );
}

/** Type at least 3 letters to search. The answers are examples. */
const meta = {
  title: "App/PlaceSearchInput",
  component: PlaceSearchStory,
  parameters: { docs: { story: { inline: false, height: "16rem" } } },
  args: { source: "search", response: async () => Response.json({ results: places }) },
  argTypes: { response: { table: { disable: true } } },
  beforeEach: ({ args }) => {
    const realFetch = window.fetch;
    const fetchSpy = spyOn(window, "fetch").mockImplementation((input, init) =>
      String(input).startsWith("/api/places/") ? args.response() : realFetch(input, init)
    );
    return () => fetchSpy.mockRestore();
  },
  render: ({ source }) => <PlaceSearchStory source={source} />,
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

const search = (canvasElement: HTMLElement) =>
  userEvent.type(within(canvasElement).getByRole("combobox", { name: "Place" }), "Belém");

export const Results: Story = {
  play: async ({ canvasElement }) => {
    await search(canvasElement);
    await expect(screen.findAllByRole("option")).resolves.toHaveLength(2);
  },
};

export const Searching: Story = {
  args: { response: () => new Promise(() => {}) },
  play: async ({ canvasElement }) => {
    await search(canvasElement);
    await expect(screen.findByText("Loading…")).resolves.toBeInTheDocument();
  },
};

export const NoResults: Story = {
  args: { response: async () => Response.json({ results: [] }) },
  play: async ({ canvasElement }) => {
    await search(canvasElement);
    await expect(screen.findByText(/^No places found/)).resolves.toBeInTheDocument();
  },
};

export const SearchFailure: Story = {
  args: { response: async () => new Response(null, { status: 500 }) },
  play: async ({ canvasElement }) => {
    await search(canvasElement);
    await expect(screen.findByText("Failed to load suggestions.")).resolves.toBeInTheDocument();
  },
};
