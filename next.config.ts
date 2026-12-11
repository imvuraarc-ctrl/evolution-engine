import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev-mode e2e check (`npm run test:e2e:dev`) builds into its own folder, so it never
  // collides with a `next dev` the owner is running (Next allows one dev server per folder).
  distDir: process.env.EVOLUTION_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
