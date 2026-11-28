import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray package-lock.json one folder up made Next guess the wrong root;
  // pin the root to this folder.
  outputFileTracingRoot: import.meta.dirname,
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
