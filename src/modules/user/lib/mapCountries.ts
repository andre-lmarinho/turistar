type Ring = [number, number][];

type CountryFeature = {
  type: "Feature";
  geometry: { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] } | null;
  properties: {
    name: string;
    "ISO3166-1-Alpha-2": string;
  };
};

export interface MapCountries {
  type: "FeatureCollection";
  features: CountryFeature[];
}

export async function loadMapCountries(signal: AbortSignal): Promise<MapCountries> {
  const response = await fetch("/data/countries.geojson", {
    cache: "force-cache",
    signal,
  });

  if (!response.ok) {
    throw new Error("Unable to load travel map country boundaries");
  }

  const data: MapCountries = await response.json();

  return {
    ...data,
    features: data.features.filter(
      ({ geometry, properties }) => geometry && properties["ISO3166-1-Alpha-2"].toLowerCase() !== "aq"
    ),
  };
}
