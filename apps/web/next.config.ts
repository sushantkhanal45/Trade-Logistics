import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser tests (npm run test:e2e) build into their own folder, so they can run
  // while a normal dev server is up.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  experimental: {
    // Product import uploads a CSV of up to 2 MB through a Server Action (default limit 1 MB).
    serverActions: { bodySizeLimit: "3mb" },
  },
  // Product photos are resized and converted by Cloudinary, not by the Next.js server.
  images: { loader: "custom", loaderFile: "./src/lib/image-loader.ts" },
  partialPrefetching: true,
  // Request a Quote is now the "Buying products" topic of the contact form. The visitor's
  // query (?product=…, ?from=cart) is passed through to the contact page.
  async redirects() {
    return [{ source: "/:lang(en|ne)/quote", destination: "/:lang/contact?topic=buying", permanent: true }];
  },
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
