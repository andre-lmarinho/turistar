/**
 * Kinds of place that the search knows. `category` is the Geoapify category, and `words` are what a
 * traveler types to list places of that kind, in both languages and without accents.
 */
const PLACE_KINDS = {
  restaurant: {
    label: "kindRestaurant",
    category: "catering.restaurant",
    words: "restaurante restaurantes restaurant restaurants",
  },
  cafe: { label: "kindCafe", category: "catering.cafe", words: "cafe cafes cafeteria cafeterias coffee" },
  bar: { label: "kindBar", category: "catering.bar", words: "bar bares bars" },
  hotel: {
    label: "kindHotel",
    category: "accommodation",
    words: "hotel hoteis hotels hostel hostels pousada pousadas",
  },
  museum: { label: "kindMuseum", category: "entertainment.museum", words: "museu museus museum museums" },
  park: { label: "kindPark", category: "leisure.park", words: "parque parques park parks" },
  beach: { label: "kindBeach", category: "beach", words: "praia praias beach beaches" },
  worship: {
    label: "kindWorship",
    category: "religion.place_of_worship",
    words: "igreja igrejas church churches",
  },
  market: {
    label: "kindMarket",
    category: "commercial.marketplace",
    words: "mercado mercados feira feiras market markets",
  },
  mall: { label: "kindMall", category: "commercial.shopping_mall", words: "shopping shoppings mall malls" },
  supermarket: {
    label: "kindSupermarket",
    category: "commercial.supermarket",
    words: "supermercado supermercados supermarket",
  },
  pharmacy: {
    label: "kindPharmacy",
    category: "healthcare.pharmacy",
    words: "farmacia farmacias pharmacy pharmacies",
  },
  viewpoint: {
    label: "kindViewpoint",
    category: "tourism.attraction.viewpoint",
    words: "mirante mirantes viewpoint viewpoints",
  },
} as const;

export type PlaceKind = keyof typeof PLACE_KINDS;

const KINDS = Object.keys(PLACE_KINDS) as PlaceKind[];
const KIND_BY_WORD = new Map<string, PlaceKind>(
  KINDS.flatMap((kind) => PLACE_KINDS[kind].words.split(" ").map((word) => [word, kind] as const))
);

export function kindOfWord(word: string): PlaceKind | undefined {
  return KIND_BY_WORD.get(word);
}

export function kindOfCategory(category = ""): PlaceKind | undefined {
  return KINDS.find((kind) => `${category}.`.startsWith(`${PLACE_KINDS[kind].category}.`));
}

export function categoryOfKind(kind: PlaceKind): string {
  return PLACE_KINDS[kind].category;
}

/** The message key of the name of a kind. */
export function labelOfKind(kind: PlaceKind) {
  return PLACE_KINDS[kind].label;
}
