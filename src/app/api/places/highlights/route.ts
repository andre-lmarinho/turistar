import { type NextRequest, NextResponse } from "next/server";

import { getUnauthorizedResponse } from "@/features/auth/lib/routeAuth";
import { readCoordinates, readLanguage } from "@/features/search/lib/placeRequest";
import { listHighlights } from "@/features/search/services/listHighlights";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const unauthorized = await getUnauthorizedResponse();
  if (unauthorized) return unauthorized;

  const destination = readCoordinates(new URL(request.url).searchParams);
  if (!destination) return NextResponse.json({ error: "Coordinates are required." }, { status: 400 });

  try {
    return NextResponse.json(await listHighlights(await readLanguage(), destination));
  } catch (error) {
    console.error("Destination highlights failed", error);
    return NextResponse.json({ error: "Failed to load highlights." }, { status: 500 });
  }
}
