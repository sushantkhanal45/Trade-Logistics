/**
 * Page views go to Vercel Web Analytics (components/analytics/SiteAnalytics.tsx). Before a view
 * leaves the browser, its address is cut down to what the owner needs to read the reports:
 *
 * - Query: only the keys below. Anything else is dropped, above all an order link's `?t=`,
 *   which opens that buyer's order and invoice like a password.
 * - Order pages: the order number becomes `[orderNo]`, so the reports count order pages, not buyers.
 * - The `#fragment` is dropped.
 */
const KEPT_QUERY = new Set([
  "q", // product search
  "page", // page of a category
  "product", // Contact page, asked about a product
  "topic", // Contact page topic
  "from", // Contact page opened from the cart
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "ref",
]);

const ORDER_PATH = /^\/([a-z]{2})\/order\/[^/]+/;

/** The address to report for a page view, without anything private. */
export function analyticsUrl(href: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return href.split(/[?#]/)[0];
  }
  for (const key of [...url.searchParams.keys()]) {
    if (!KEPT_QUERY.has(key)) url.searchParams.delete(key);
  }
  url.hash = "";
  url.pathname = url.pathname.replace(ORDER_PATH, "/$1/order/[orderNo]");
  return url.toString();
}
