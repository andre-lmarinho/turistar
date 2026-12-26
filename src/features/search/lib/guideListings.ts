import type { HighlightGroup } from "../types";

export interface GuideListing {
  group: HighlightGroup;
  name: string;
  latitude?: number;
  longitude?: number;
  wikidataId?: string;
}

/** A place in the source of a guide, such as `{{eat | name=Volpetti | lat=41.88 | long=12.47 }}`. */
const LISTING = /\{\{\s*(see|do|eat)\s*(\|(?:[^{}]|\{\{[^{}]*\}\})*)\}\}/gi;
/** One `| field=value`. A link or a template in the value can have a `|` of its own. */
const FIELD = /\|\s*(\w+)\s*=((?:\[\[[^\]]*\]\]|\{\{[^{}]*\}\}|[^|])*)/g;

export function parseListings(source: string): GuideListing[] {
  return [...withoutComments(source).matchAll(LISTING)].flatMap(([, group, body]) => {
    const fields = Object.fromEntries([...body.matchAll(FIELD)].map(([, key, value]) => [key, value.trim()]));
    const name = plainText(fields.name ?? "");
    if (!name) return [];
    const hasPosition = isNumber(fields.lat) && isNumber(fields.long);
    return [
      {
        group: group.toLowerCase() as HighlightGroup,
        name,
        latitude: hasPosition ? Number(fields.lat) : undefined,
        longitude: hasPosition ? Number(fields.long) : undefined,
        wikidataId: fields.wikidata || undefined,
      },
    ];
  });
}

/** A pattern would take minutes on a page full of comments that never end, and anyone can edit a guide. */
function withoutComments(source: string): string {
  const [start, ...rest] = source.split("<!--");
  return start + rest.map((part) => part.split("-->").slice(1).join("")).join("");
}

const isNumber = (text = "") => text !== "" && Number.isFinite(Number(text));

function plainText(markup: string): string {
  return markup
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\{\{[^{}]*\}\}|<[^>]*>|'{2,}/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
