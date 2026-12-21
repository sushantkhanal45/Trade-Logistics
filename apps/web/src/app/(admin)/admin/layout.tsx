import type { Metadata } from "next";
import "../../globals.css";
import { mukta } from "../../fonts";

export const metadata: Metadata = {
  title: "Admin | Pawan International Trade and Logistics",
  robots: { index: false, follow: false },
};

/** Separate root layout: the admin panel is English-only and has no public header/footer. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en" className={`${mukta.variable} h-full scroll-pb-28 antialiased`}>
      <body className="min-h-full bg-muted">{children}</body>
    </html>
  );
}
