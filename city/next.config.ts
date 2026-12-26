import path from "node:path";
import type { NextConfig } from "next";

const secure = process.env.CITY_PUBLIC_URL?.startsWith("https://") ?? false;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  turbopack: {
    // The City shares the engine's design code (colours, fonts, the mark), which sits one folder up.
    root: path.join(import.meta.dirname, ".."),
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // A private test: nothing here belongs in a search engine.
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          ...(secure ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
        ],
      },
    ];
  },
};

export default nextConfig;
