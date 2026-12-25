"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { retryOutbox } from "@/actions/admin/outbox";
import { buttonClass } from "./form";

/** Dashboard "Try again" for emails and sheet rows that gave up. */
export function RetryOutboxButton() {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await retryOutbox();
          toast.info("Trying again. If it still fails, this page will say so.");
        })
      }
      className={buttonClass.outline}
    >
      {pending ? "Trying…" : "Try again"}
    </button>
  );
}
