"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth/dal";
import { deliverOutbox, retryFailed } from "@/lib/outbox";

/** Dashboard "Try again": puts records that gave up back in the Google Sheet queue. */
export async function retrySheetSync(): Promise<void> {
  await requireAdmin();
  if ((await retryFailed()) > 0) after(deliverOutbox);
  revalidatePath("/admin", "layout");
}
