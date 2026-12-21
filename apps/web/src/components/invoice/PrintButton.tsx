"use client";

import { Printer } from "lucide-react";

/** Opens the browser's print dialog, where "Save as PDF" is also offered. */
export function PrintButton({ label, className }: { label: string; className: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      <Printer aria-hidden className="size-4" strokeWidth={1.75} />
      {label}
    </button>
  );
}
