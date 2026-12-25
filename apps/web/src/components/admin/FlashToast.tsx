"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Shows the result of an action that redirected here, such as ?deleted=1. The parameter is
 * then taken out of the address, so a refresh or the Back button doesn't repeat the message.
 */
export function FlashToast({ param, message }: { param: string; message: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(param)) return;
    url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
    toast.success(message);
  }, [param, message]);
  return null;
}
