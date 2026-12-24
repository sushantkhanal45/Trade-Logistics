import { jsonLdString } from "@/lib/structured-data";

/** Structured data for search engines. Not shown on the page. */
export function JsonLd({ data }: { data: unknown }) {
  // The JSON is built by our own code and escaped (see jsonLdString), not taken from HTML.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
