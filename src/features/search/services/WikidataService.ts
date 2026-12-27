import "server-only";

import { commonsImageUrl } from "../lib/commonsImage";
import { queryWikimedia } from "./wikimedia";

export async function fetchWikidataImage(entityId: string): Promise<string | undefined> {
  try {
    const { claims } = await queryWikimedia<{
      claims?: { P18?: { mainsnak: { datavalue?: { value: string } } }[] };
    }>("www.wikidata.org", { action: "wbgetclaims", entity: entityId, property: "P18" });
    const image = claims?.P18?.find(({ mainsnak }) => mainsnak.datavalue)?.mainsnak.datavalue;
    return image && commonsImageUrl(image.value);
  } catch (error) {
    console.error("Wikidata image lookup failed", { entityId }, error);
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
