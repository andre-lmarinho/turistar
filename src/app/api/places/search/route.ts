import type { NextRequest } from "next/server";
import { suggestionsResponse } from "@/features/search/lib/suggestionsResponse";
import { fetchGeoapifyPlaceSearch } from "@/features/search/services/GeoapifyService";

export const dynamic = "force-dynamic";
export const GET = (req: NextRequest) => suggestionsResponse(req, "name", fetchGeoapifyPlaceSearch);
