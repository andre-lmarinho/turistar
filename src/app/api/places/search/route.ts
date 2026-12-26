import type { NextRequest } from "next/server";

import { readLanguage } from "@/features/search/lib/placeRequest";
import { suggestionsResponse } from "@/features/search/lib/suggestionsResponse";
import { searchPlaces } from "@/features/search/services/searchPlaces";

export const dynamic = "force-dynamic";
export const GET = (request: NextRequest) =>
  suggestionsResponse(request, async (text, near) => searchPlaces(text, await readLanguage(), near));
