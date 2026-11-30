import { SITE_CATEGORIES, categoryPath } from "./lib/shared.js";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,

  async redirects() {
    // Legacy front-page section links (?category=World) now live on their own
    // pages. Handled here so the homepage itself stays cacheable.
    return SITE_CATEGORIES.map((category) => ({
      source: "/",
      has: [{ type: "query", key: "category", value: category }],
      destination: categoryPath(category),
      permanent: false
    }));
  }
};

export default nextConfig;
