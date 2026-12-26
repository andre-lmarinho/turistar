import "server-only";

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

    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName)}?width=400`;
  } catch (error) {
    console.error(`Failed to fetch Wikidata image for ${entityId}`, error);
    return undefined;
  }
}
