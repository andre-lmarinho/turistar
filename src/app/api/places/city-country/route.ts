import { suggestionsRoute } from "@/features/search/lib/placesRoute";
import { searchDestinations } from "@/features/search/services/GeoapifyService";

export const dynamic = "force-dynamic";
export const GET = suggestionsRoute(searchDestinations);
