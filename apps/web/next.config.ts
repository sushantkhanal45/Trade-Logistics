import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    // Product import uploads a CSV of up to 2 MB through a Server Action (default limit 1 MB).
    serverActions: { bodySizeLimit: "3mb" },
  },
  // Product photos are resized and converted by Cloudinary, not by the Next.js server.
  images: { loader: "custom", loaderFile: "./src/lib/image-loader.ts" },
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
