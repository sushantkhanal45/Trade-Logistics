import type { Metadata } from "next";
import "../../globals.css";
import { mukta } from "../../fonts";
import { Toaster } from "@/components/ui/Toaster";
import { SIDEBAR_SCRIPT } from "@/lib/admin/sidebar";

export const metadata: Metadata = {
  title: "Admin | Pawan International Trade and Logistics",
  robots: { index: false, follow: false },
  // Lets the owner add the admin to a phone's Home Screen. On an iPhone, that is the only way
  // order alerts can arrive with the admin closed (Settings → Order alerts).
  manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "PITL admin" },
};

/**
 * Separate root layout: the admin panel is English-only and has no public header/footer.
 * The window's scrollbar is hidden here (the page still scrolls by wheel, touch and keys);
 * the public site keeps it. The script in <head> restores a collapsed sidebar before the
 * first paint; it marks <html>, hence suppressHydrationWarning there.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html
      lang="en"
      className={`${mukta.variable} h-full scroll-pb-28 antialiased [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
      </head>
      <body className="min-h-full bg-muted">
        {children}
        <Toaster label="Notifications" />
      </body>
    </html>
  );
}
