import type { NextRequest } from "next/server";

import { suggestionsResponse } from "@/features/search/lib/suggestionsResponse";
import { searchPlaces } from "@/features/search/services/GeoapifyService";

export const dynamic = "force-dynamic";
export const GET = (request: NextRequest) => suggestionsResponse(request, searchPlaces);
