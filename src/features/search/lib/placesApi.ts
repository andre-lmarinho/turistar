import { type Coordinates, coordinatesOf } from "@/lib/coordinates";

/** What a route under `/api/places` can be asked about. */
export type PlaceQuery = {
  text?: string;
  placeId?: string;
  /** The point to search around. */
  near?: Coordinates | null;
};

function writeQuery({ text, placeId, near }: PlaceQuery): URLSearchParams {
  return new URLSearchParams({
    ...(text && { text }),
    ...(placeId && { placeId }),
    ...(near && { lat: String(near.latitude), lon: String(near.longitude) }),
  });
}

export function readQuery(params: URLSearchParams): PlaceQuery {
  const read = (key: string) => params.get(key)?.trim() || undefined;
  const readNumber = (key: string) => {
    const value = Number(read(key) ?? Number.NaN);
    return Number.isFinite(value) ? value : null;
  };
  return {
    text: read("text"),
    placeId: read("placeId"),
    near: coordinatesOf({ latitude: readNumber("lat"), longitude: readNumber("lon") }),
  };
}

export async function fetchPlaces<T>(route: string, query: PlaceQuery, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/places/${route}?${writeQuery(query)}`, { signal });
  if (!response.ok) throw new Error(`Places request (${route}) failed: HTTP ${response.status}`);
  return response.json();
}
