import "server-only";

import { commonsImageUrl } from "../lib/commonsImage";
import { queryWikimedia } from "./wikimedia";

type WikidataEntityResponse = {
  entities?: Record<
    string,
    {
      claims?: {
        P18?: Array<{
          mainsnak?: {
            datavalue?: {
              value?: string;
            };
          };
        }>;
      };
    }
  >;
};

export async function fetchWikidataImage(entityId: string): Promise<string | undefined> {
  if (!/^Q\d+$/.test(entityId)) return undefined;

  const url = `https://www.wikidata.org/wiki/Special:EntityData/${entityId}.json`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = (await res.json()) as WikidataEntityResponse;
    const entity = data.entities?.[entityId];
    const claims = entity?.claims?.P18 ?? [];
    const fileName = claims.find((claim) => claim.mainsnak?.datavalue?.value)?.mainsnak?.datavalue?.value;

    if (!fileName) return undefined;

    return commonsImageUrl(fileName);
  } catch (error) {
    console.error(`Failed to fetch Wikidata image for ${entityId}`, error);
    return undefined;
  }
}

/** The API accepts no more in one request. */
const MAX_NAMES = 50;

/** The names of entities in a language. The ones without a name in it are left out. */
export async function fetchWikidataNames(ids: string[], language: string): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  try {
    const { entities = {} } = await queryWikimedia<{
      entities?: Record<string, { labels?: Record<string, { value: string }> }>;
    }>("www.wikidata.org", {
      action: "wbgetentities",
      ids: ids.slice(0, MAX_NAMES).join("|"),
      props: "labels",
      languages: language,
    });
    return new Map(
      Object.entries(entities).flatMap(([id, { labels }]) => {
        const name = labels?.[language]?.value;
        return name ? [[id, name] as const] : [];
      })
    );
  } catch (error) {
    console.error("Wikidata name lookup failed", { language }, error);
    return new Map();
  }
}
