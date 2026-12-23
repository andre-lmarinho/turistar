import type { NextRequest } from "next/server";

import { suggestionsResponse } from "@/features/search/lib/suggestionsResponse";
import { searchDestinations } from "@/features/search/services/GeoapifyService";

export const dynamic = "force-dynamic";
export const GET = (request: NextRequest) => suggestionsResponse(request, searchDestinations);
