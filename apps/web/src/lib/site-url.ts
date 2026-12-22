/**
 * Absolute origin for canonical URLs, the sitemap, share previews and links in emails.
 * Set NEXT_PUBLIC_SITE_URL to the live domain before launch; search engines, WhatsApp
 * previews and email links all need absolute URLs.
 */
export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");
