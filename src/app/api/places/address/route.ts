import type { NextRequest } from "next/server";
import { fetchGeoapifyAddressAutocomplete } from "@/features/search/services/GeoapifyService";
import { suggestionsResponse } from "../_lib/suggestions";

export const dynamic = "force-dynamic";
export const GET = (req: NextRequest) => suggestionsResponse(req, "text", fetchGeoapifyAddressAutocomplete);
