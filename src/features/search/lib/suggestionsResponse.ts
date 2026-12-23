import { type NextRequest, NextResponse } from "next/server";

import { getUnauthorizedResponse } from "@/features/auth/lib/routeAuth";

import { type AutocompletePlace, MIN_SEARCH_LENGTH } from "../types";

function readCoordinates(params: URLSearchParams) {
  const read = (key: string) => {
    const value = params.get(key)?.trim();
    return value ? Number(value) : Number.NaN;
  };
  const latitude = read("lat");
  const longitude = read("lon");
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : undefined;
}

/** Answers a suggestion request: `text` is the search, and `lat` with `lon` favor places nearby. */
export async function suggestionsResponse(
  request: NextRequest,
  search: (text: string, near?: { latitude: number; longitude: number }) => Promise<AutocompletePlace[]>
): Promise<NextResponse> {
  const unauthorized = await getUnauthorizedResponse();
  if (unauthorized) return unauthorized;

  const { pathname, searchParams } = new URL(request.url);
  const text = searchParams.get("text")?.trim() ?? "";
  if (text.length < MIN_SEARCH_LENGTH) {
    return NextResponse.json(
      { error: `Query must be at least ${MIN_SEARCH_LENGTH} characters.` },
      { status: 400 }
    );
  }

  const near = readCoordinates(searchParams);
  try {
    return NextResponse.json({ results: await search(text, near) });
  } catch (error) {
    console.error("Place suggestions failed", { path: pathname, hasCoordinates: near !== undefined }, error);
    return NextResponse.json({ error: "Failed to load suggestions." }, { status: 500 });
  }
}
