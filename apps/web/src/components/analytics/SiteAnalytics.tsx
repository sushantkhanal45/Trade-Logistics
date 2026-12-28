"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { analyticsUrl } from "@/lib/analytics";

const clean = (event: BeforeSendEvent): BeforeSendEvent => ({ ...event, url: analyticsUrl(event.url) });

/**
 * Vercel Web Analytics for the public site: page views, without cookies. The admin has its own
 * root layout and isn't counted. Rendered only on the live (production) deployment; see
 * app/(site)/[lang]/layout.tsx.
 */
export function SiteAnalytics() {
  return <Analytics beforeSend={clean} />;
}
