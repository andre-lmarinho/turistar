import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { OPTIMIZED_IMAGE_HOSTS } from "./src/lib/security/imageHosts";
import { getSecurityHeaders } from "./src/lib/security/securityHeaders";

const withMDX = createMDX({
  extension: /\.mdx?$/,
});

const nextConfig: NextConfig = {
  // Only the Docker image runs the standalone server. `next start` does not support it.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  reactStrictMode: true,
  poweredByHeader: false,
  pageExtensions: ["ts", "tsx", "js", "jsx", "md", "mdx"],
  turbopack: {
    // Turbopack's CSS parser does not know ::scroll-button yet. It keeps the rules and only warns.
    ignoreIssue: [{ path: "**/DayNavigation.module.css", description: /scroll-button/ }],
  },
  images: {
    remotePatterns: [...OPTIMIZED_IMAGE_HOSTS],
  },
  async headers() {
    return [{ source: "/:path*", headers: getSecurityHeaders(process.env.NODE_ENV !== "production") }];
  },
};

export default createNextIntlPlugin()(withMDX(nextConfig));
