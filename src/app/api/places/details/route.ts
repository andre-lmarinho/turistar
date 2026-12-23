import { type NextRequest, NextResponse } from "next/server";

import { getUnauthorizedResponse } from "@/features/auth/lib/routeAuth";
import { fetchPlaceDetails } from "@/features/search/services/fetchPlaceDetails";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const unauthorized = await getUnauthorizedResponse();
  if (unauthorized) return unauthorized;

  const placeId = new URL(request.url).searchParams.get("placeId")?.trim();
  if (!placeId) return NextResponse.json({ error: "Place ID is required." }, { status: 400 });

  try {
    return NextResponse.json(await fetchPlaceDetails(placeId));
  } catch (error) {
    console.error("Place details failed", { placeId }, error);
    return NextResponse.json({ error: "Failed to load place details." }, { status: 500 });
  }
}
