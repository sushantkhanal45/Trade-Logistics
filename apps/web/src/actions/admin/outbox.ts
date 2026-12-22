"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth/dal";
import { deliverOutbox, retryFailed } from "@/lib/outbox";

/** Dashboard "Try again": puts sheet rows and emails that gave up back in the queue. */
export async function retryOutbox(): Promise<void> {
  await requireAdmin();
  if ((await retryFailed()) > 0) after(deliverOutbox);
  revalidatePath("/admin", "layout");
}
