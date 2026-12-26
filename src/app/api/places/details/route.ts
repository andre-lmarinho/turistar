import { type NextRequest, NextResponse } from "next/server";

import { getUnauthorizedResponse } from "@/features/auth/lib/routeAuth";
import { readCoordinates, readLanguage } from "@/features/search/lib/placeRequest";
import { fetchPlaceDetails, fetchPointDetails } from "@/features/search/services/fetchPlaceDetails";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const unauthorized = await getUnauthorizedResponse();
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const placeId = searchParams.get("placeId")?.trim();
  const point = readCoordinates(searchParams);

  try {
    if (placeId) return NextResponse.json(await fetchPlaceDetails(placeId));
    if (point) return NextResponse.json(await fetchPointDetails(point, await readLanguage()));
  } catch (error) {
    console.error("Place details failed", { placeId }, error);
    return NextResponse.json({ error: "Failed to load place details." }, { status: 500 });
  }

  return NextResponse.json({ error: "A place ID or coordinates are required." }, { status: 400 });
}
