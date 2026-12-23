"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ComponentProps } from "react";

/**
 * A filter dropdown in an admin GET form that applies as soon as an option is picked.
 * It reads the whole form (search text, other filters, hidden fields) and opens the same
 * address with them, back to page 1. Without JavaScript the form's own button still works.
 */
export function FilterSelect({ onChange, ...props }: ComponentProps<"select">) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <select
      {...props}
      aria-busy={pending || undefined}
      onChange={(e) => {
        onChange?.(e);
        const form = e.currentTarget.form;
        if (!form) return;
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(form)) {
          if (typeof value === "string" && value !== "" && key !== "page") params.set(key, value);
        }
        const path = new URL(form.action, window.location.href).pathname;
        const qs = params.toString();
        startTransition(() => router.push(qs ? `${path}?${qs}` : path));
      }}
    />
  );
}
