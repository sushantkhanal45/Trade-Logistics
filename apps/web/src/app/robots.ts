import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Admin, API and buyers' private order links are never for search engines.
      // Order pages also send noindex; this saves crawlers the request.
      disallow: ["/admin", "/api/", "/en/order/", "/ne/order/", "/en/cart", "/ne/cart", "/en/checkout", "/ne/checkout"],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}
