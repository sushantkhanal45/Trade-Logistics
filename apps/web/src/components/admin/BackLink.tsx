import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-my-3 inline-flex items-center gap-1 py-3 text-sm text-muted-foreground hover:text-foreground">
      <ChevronLeft aria-hidden className="size-4" />
      {children}
    </Link>
  );
}
