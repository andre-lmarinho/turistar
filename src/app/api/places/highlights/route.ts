import { placesRoute } from "@/features/search/lib/placesRoute";
import { listHighlights } from "@/features/search/services/listHighlights";

export const dynamic = "force-dynamic";
export const GET = placesRoute(({ near }, language) => (near ? listHighlights(language, near) : null));
