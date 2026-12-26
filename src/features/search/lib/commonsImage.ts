/** The address of a Wikimedia Commons picture, in the size that the app shows. */
export function commonsImageUrl(fileName: string): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName)}?width=400`;
}
