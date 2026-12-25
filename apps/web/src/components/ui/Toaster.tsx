"use client";

import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { Toaster as Sonner } from "sonner";

/**
 * Short messages about something the visitor just did (docs/design-system/MASTER.md → Toasts).
 * Rendered once in each root layout. Bottom right on laptops; on phones bottom centre. Either
 * way it sits above the floating chat button (site) or the save bar (admin).
 * Form mistakes and lasting confirmations stay on the page, never here.
 */
export function Toaster({ label }: { label: string }) {
  return (
    <Sonner
      position="bottom-right"
      offset={{ bottom: 104, right: 32 }}
      mobileOffset={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))", left: 16, right: 16 }}
      containerAriaLabel={label}
      icons={{
        success: <CircleCheck aria-hidden className="size-5 text-primary" strokeWidth={2} />,
        error: <CircleAlert aria-hidden className="size-5 text-destructive" strokeWidth={2} />,
        info: <Info aria-hidden className="size-5 text-brass-deep" strokeWidth={2} />,
      }}
      className="print:hidden"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-center gap-3 rounded-xl border border-border bg-card py-2 pr-2 pl-4 font-sans text-foreground shadow-(--shadow-float) md:w-[356px]",
          content: "min-w-0 flex-1 py-1.5",
          title: "text-sm leading-normal font-medium wrap-break-word",
          description: "mt-0.5 text-sm text-muted-foreground wrap-break-word",
          icon: "shrink-0",
          actionButton:
            "inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg px-3 text-sm font-semibold text-primary transition-colors duration-200 hover:bg-primary-soft",
        },
      }}
    />
  );
}
