import type { MetadataRoute } from "next";

import { isOfficialInstance } from "@/lib/env/officialInstance";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/urls/paths";
import { SITE_URL } from "@/lib/urls/siteUrl";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const legalPaths = isOfficialInstance() ? [PRIVACY_PATH, TERMS_PATH] : [];
  return [
    { url: `${SITE_URL}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    ...legalPaths.map((path) => ({
      url: `${SITE_URL}${path}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
