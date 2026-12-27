import { placesRoute } from "@/features/search/lib/placesRoute";
import { fetchPlaceDetails, fetchPointDetails } from "@/features/search/services/fetchPlaceDetails";

export const dynamic = "force-dynamic";
export const GET = placesRoute(({ placeId, near }, language) => {
  if (placeId) return fetchPlaceDetails(placeId);
  return near ? fetchPointDetails(near, language) : null;
});
