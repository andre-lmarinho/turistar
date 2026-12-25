/** Hosts of place photos, which the Next.js image optimizer may load. */
export const OPTIMIZED_IMAGE_HOSTS = [
  { protocol: "https", hostname: "commons.wikimedia.org", pathname: "/wiki/Special:FilePath/**" },
  // commons.wikimedia.org redirects Special:FilePath to one of these.
  { protocol: "https", hostname: "upload.wikimedia.org", pathname: "/wikipedia/**" },
  { protocol: "https", hostname: "thumb.wikimedia.org", pathname: "/wikipedia/**" },
] as const;

/** Every host that pages may show images from. */
export const IMAGE_ORIGINS = [
  ...OPTIMIZED_IMAGE_HOSTS.map(({ hostname }) => `https://${hostname}`),
  // The default trip cover, in TripCover.tsx.
  "https://images.unsplash.com",
];
