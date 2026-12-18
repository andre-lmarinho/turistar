export type MapCountry = {
  code: string;
  name: string;
  path: string;
};

export type MapCountries = MapCountry[];

export async function loadMapCountries(signal: AbortSignal): Promise<MapCountries> {
  const response = await fetch("/data/countries.equal-earth.json", {
    cache: "force-cache",
    signal,
  });

  if (!response.ok) {
    throw new Error("Unable to load travel map country boundaries");
  }

  return response.json();
}
