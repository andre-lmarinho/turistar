import "server-only";

import { type NextRequest, NextResponse } from "next/server";
import { getLocale } from "next-intl/server";

import { getUnauthorizedResponse } from "@/features/auth/lib/routeAuth";

import { type AutocompletePlace, MIN_SEARCH_LENGTH } from "../types";
import { type PlaceQuery, readQuery } from "./placesApi";

/**
 * A route under `/api/places`, for signed-in visitors only. `answer` gets the language of the visitor without
 * its region, as the place sources expect it. It returns null when the query lacks what it needs.
 */
export function placesRoute(answer: (query: PlaceQuery, language: string) => Promise<object> | null) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const unauthorized = await getUnauthorizedResponse();
    if (unauthorized) return unauthorized;

    const { pathname, searchParams } = new URL(request.url);
    const [language] = (await getLocale()).split("-");
    try {
      const body = await answer(readQuery(searchParams), language);
      return body
        ? NextResponse.json(body)
        : NextResponse.json({ error: "The search is incomplete." }, { status: 400 });
    } catch (error) {
      console.error("Places request failed", { path: pathname }, error);
      return NextResponse.json({ error: "Failed to load places." }, { status: 500 });
    }
  };
}

type Search = (text: string, language: string, near: PlaceQuery["near"]) => Promise<AutocompletePlace[]>;

export const suggestionsRoute = (search: Search) =>
  placesRoute(({ text = "", near }, language) =>
    text.length < MIN_SEARCH_LENGTH ? null : search(text, language, near).then((results) => ({ results }))
  );
