"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { CATALOG_TAG } from "@/lib/catalog";
import { applyImport, IMPORT_MAX_BYTES, planImport, type ImportPlan } from "@/lib/admin/product-import";

export type ImportState =
  | { status: "idle" }
  | { status: "preview"; plan: ImportPlan; fileName: string }
  | { status: "done"; created: number; updated: number }
  | { status: "error"; message: string };

function readFile(formData: FormData): File | string {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return "Choose a CSV file first.";
  if (file.size > IMPORT_MAX_BYTES) return "The file is over 2 MB. Split it into smaller files.";
  return file;
}

/** Checks a file and shows what would change. Saves nothing. */
export async function previewImport(_prev: ImportState, formData: FormData): Promise<ImportState> {
  await requireAdmin();
  const file = readFile(formData);
  if (typeof file === "string") return { status: "error", message: file };
  try {
    return { status: "preview", plan: await planImport(await file.arrayBuffer()), fileName: file.name };
  } catch (err) {
    console.error("previewImport failed", err);
    return { status: "error", message: "Could not read the file. Please try again." };
  }
}

/**
 * Imports the file the admin previewed. It is checked again here, against the
 * catalogue as it is now; if anything no longer passes, the new preview is returned
 * instead and nothing is saved.
 */
export async function runImport(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const admin = await requireAdmin();
  const file = readFile(formData);
  if (typeof file === "string") return { status: "error", message: file };

  let result;
  try {
    result = await applyImport(await file.arrayBuffer(), admin.id, file.name);
  } catch (err) {
    console.error("runImport failed", err);
    return { status: "error", message: "The import was not saved. Nothing was changed. Please try again." };
  }
  if (!result.ok) return { status: "preview", plan: result.plan, fileName: file.name };

  updateTag(CATALOG_TAG);
  revalidatePath("/admin", "layout");
  return { status: "done", created: result.created, updated: result.updated };
}
