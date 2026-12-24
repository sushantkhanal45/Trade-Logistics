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
  // On every response. No other site may show these pages in a frame (the admin, checkout and
  // order pages could otherwise be overlaid to trick a click); files are used as the type they
  // are sent as; and links to other sites carry only our origin, never a page address, so the
  // private ?t= of an order link doesn't end up in another site's logs.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  // Request a Quote is now the "Buying products" topic of the contact form. The visitor's
  // query (?product=…, ?from=cart) is passed through to the contact page.
  async redirects() {
    return [
      { source: "/:lang(en|ne)/quote", destination: "/:lang/contact?topic=buying", permanent: true },
      // Price requests arrive as enquiries ("Buying products") since the forms were merged.
      { source: "/admin/quotes/:path*", destination: "/admin/enquiries", permanent: false },
    ];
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
