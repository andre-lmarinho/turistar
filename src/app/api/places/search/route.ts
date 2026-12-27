import { suggestionsRoute } from "@/features/search/lib/placesRoute";
import { searchPlaces } from "@/features/search/services/searchPlaces";

export const dynamic = "force-dynamic";
export const GET = suggestionsRoute(searchPlaces);
