import "server-only";
import mongoose, { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { parseCell, parseCsv, toCsv } from "@/lib/csv";
import { productSchema, slugify } from "@/lib/validation/product";
import { AuditLogModel, CategoryModel, PriceChangeModel, ProductModel } from "@/models";
import type { ProductStatus } from "@/models/enums";

/*
 * Bulk import and export of products as CSV (what Excel opens and saves).
 *
 * A product is matched by its URL name. Each column in the file is written; a column
 * left out of the file is not touched, so a file with only url_name and price_npr
 * changes prices and nothing else. An empty cell clears an optional value (an empty
 * price means "Ask for price"); empty yes/no, status and order cells keep the current
 * value, or the default for a new product. Photos are not part of the file.
 *
 * The whole file is checked first and saved in one transaction: either every row is
 * saved or none is.
 */

export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 3000;

const COLUMNS = [
  { key: "url_name", label: "URL name" },
  { key: "name_en", label: "English name" },
  { key: "name_ne", label: "Nepali name" },
  { key: "category", label: "Category" },
  { key: "unit", label: "Unit" },
  { key: "unit_ne", label: "Nepali unit" },
  { key: "price_npr", label: "Price" },
  { key: "real_price", label: "Real price" },
  { key: "min_order", label: "Minimum order" },
  { key: "description_en", label: "English description" },
  { key: "description_ne", label: "Nepali description" },
  { key: "in_stock", label: "In stock" },
  { key: "quote_only", label: "Quote only" },
  { key: "export", label: "Export" },
  { key: "status", label: "Status" },
  { key: "sort_order", label: "Order" },
] as const;

type Column = (typeof COLUMNS)[number]["key"];
const COLUMN_KEYS = COLUMNS.map((c) => c.key) as readonly Column[];
const LABEL = Object.fromEntries(COLUMNS.map((c) => [c.key, c.label])) as Record<Column, string>;

/** Product fields an import can set. */
type ProductFields = {
  slug: string;
  nameEn: string;
  nameNe: string | null;
  categoryId: Types.ObjectId;
  unit: string;
  unitNe: string | null;
  estimatedPricePaisa: number | null;
  realPrice: boolean;
  minOrderQty: number | null;
  descriptionEn: string | null;
  descriptionNe: string | null;
  inStock: boolean;
  cartBlocked: boolean;
  availableForExport: boolean;
  status: ProductStatus;
  sortOrder: number;
};

const NEW_PRODUCT_DEFAULTS = {
  realPrice: false,
  inStock: true,
  cartBlocked: false,
  availableForExport: false,
  status: "DRAFT",
  sortOrder: 0,
} satisfies Partial<ProductFields>;

export type ImportChange = { column: string; from: string; to: string };

export type PlannedRow = {
  row: number;
  slug: string;
  name: string;
  kind: "create" | "update" | "unchanged";
  changes: ImportChange[];
};

export type ImportPlan =
  | { ok: false; fileErrors: string[] }
  | {
      ok: true;
      columns: string[];
      rows: PlannedRow[];
      rowErrors: { row: number; messages: string[] }[];
      counts: { create: number; update: number; unchanged: number };
    };

/** What applyImport needs per row; kept on the server, never sent to the browser. */
type Write = { kind: "create" | "update"; id: Types.ObjectId; set: Partial<ProductFields>; oldPrice: number | null };

const yesNo = (v: boolean) => (v ? "yes" : "no");
const statusText = (s: string) => (s === "PUBLISHED" ? "published" : "draft");
const priceText = (p: number | null) => (p === null ? "" : String(Number((p / 100).toFixed(2))));
const qtyText = (q: number | null | undefined) => (q == null ? "" : String(q));

const YES = new Set(["yes", "y", "true", "1"]);
const NO = new Set(["no", "n", "false", "0"]);

/** "Price: Enter an amount…", but not "Unit: Unit is required." */
const labelled = (c: Column, message: string) => (message.startsWith(LABEL[c]) ? message : `${LABEL[c]}: ${message}`);

/** First error message of a zod field, applied to one cell. */
function check<T>(field: keyof typeof productSchema.shape, value: string): { value: T } | { error: string } {
  const r = productSchema.shape[field].safeParse(value);
  return r.success ? { value: r.data as T } : { error: r.error.issues[0]?.message ?? "Not valid." };
}

/**
 * Reads and checks a file without saving anything. The returned plan is safe to show;
 * the writes stay internal and are rebuilt (and re-checked) when the import is run.
 */
export async function planImport(bytes: ArrayBuffer): Promise<ImportPlan> {
  return (await buildPlan(bytes)).plan;
}

async function buildPlan(bytes: ArrayBuffer): Promise<{ plan: ImportPlan; writes: Write[] }> {
  const fail = (...fileErrors: string[]) => ({ plan: { ok: false as const, fileErrors }, writes: [] });

  if (bytes.byteLength === 0) return fail("The file is empty.");
  if (bytes.byteLength > IMPORT_MAX_BYTES) return fail("The file is over 2 MB. Split it into smaller files.");

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return fail("The file isn't saved as UTF-8, so Nepali text would be lost. In Excel, use Save As › “CSV UTF-8 (Comma delimited)”.");
  }

  const records = parseCsv(text);
  if (records.length === 0) return fail("The file is empty.");
  const [header, ...body] = records;

  // Header: map each column to its position. Spaces and case don't matter.
  const position = new Map<Column, number>();
  const fileErrors: string[] = [];
  header.cells.forEach((raw, i) => {
    const name = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (name === "") return;
    if (!COLUMN_KEYS.includes(name as Column)) fileErrors.push(`Unknown column “${raw.trim()}”.`);
    else if (position.has(name as Column)) fileErrors.push(`The column “${name}” appears twice.`);
    else position.set(name as Column, i);
  });
  if (!position.has("url_name") && !position.has("name_en")) {
    fileErrors.push("The file needs a url_name or name_en column. Start from the template on this page.");
  }
  if (body.length === 0) fileErrors.push("The file has a header but no products.");
  if (body.length > IMPORT_MAX_ROWS) fileErrors.push(`The file has ${body.length} products; the limit is ${IMPORT_MAX_ROWS} per file.`);
  if (fileErrors.length) return fail(...fileErrors);

  const has = (c: Column) => position.has(c);
  const cell = (cells: string[], c: Column) => parseCell(cells[position.get(c)!] ?? "");

  await connectDb();

  const categories = await CategoryModel.find().select("slug nameEn").lean();
  const categoryByKey = new Map<string, { id: Types.ObjectId; slug: string }>();
  for (const c of categories) {
    categoryByKey.set(c.slug.toLowerCase(), { id: c._id, slug: c.slug });
    categoryByKey.set(c.nameEn.trim().toLowerCase(), { id: c._id, slug: c.slug });
  }
  const categorySlugById = new Map(categories.map((c) => [c._id.toString(), c.slug]));

  // Match key per row: the URL name, or one made from the English name.
  const keyed = body.map((r) => {
    const given = has("url_name") ? cell(r.cells, "url_name") : "";
    return { ...r, slug: given || (has("name_en") ? slugify(cell(r.cells, "name_en")) : "") };
  });
  const existing = await ProductModel.find({ slug: { $in: keyed.map((r) => r.slug).filter(Boolean) } })
    .select("slug nameEn nameNe categoryId unit unitNe estimatedPricePaisa realPrice minOrderQty descriptionEn descriptionNe inStock cartBlocked availableForExport status sortOrder")
    .lean();
  const bySlug = new Map(existing.map((p) => [p.slug, p]));

  const firstRowFor = new Map<string, number>();
  const rows: PlannedRow[] = [];
  const rowErrors: { row: number; messages: string[] }[] = [];
  const writes: Write[] = [];

  for (const r of keyed) {
    const errors: string[] = [];
    const current = bySlug.get(r.slug);
    const set: Partial<ProductFields> = {};

    if (!r.slug) {
      rowErrors.push({ row: r.row, messages: ["Needs a URL name, or an English name to make one from."] });
      continue;
    }
    const slugCheck = check<string>("slug", r.slug);
    if ("error" in slugCheck) errors.push(labelled("url_name", slugCheck.error));
    const seenAt = firstRowFor.get(r.slug);
    if (seenAt) errors.push(`Same URL name as row ${seenAt}; each product can appear once.`);
    else firstRowFor.set(r.slug, r.row);

    if (!current) {
      // Empty cells in these columns are reported below; here, columns missing from the file.
      const missing = (["name_en", "category", "unit"] as const).filter((c) => !has(c));
      if (missing.length) errors.push(`New product: the file needs ${missing.join(", ")} ${missing.length === 1 ? "column" : "columns"}.`);
      set.slug = r.slug;
    }

    const text = (c: Column, field: "nameEn" | "nameNe" | "unit" | "unitNe" | "descriptionEn" | "descriptionNe") => {
      if (!has(c)) return;
      const v = check<string | null>(field, cell(r.cells, c));
      if ("error" in v) errors.push(labelled(c, v.error));
      else (set as Record<string, unknown>)[field] = v.value;
    };
    // Required text on an existing product: an empty cell is an error, not a clear.
    text("name_en", "nameEn");
    text("name_ne", "nameNe");
    text("unit", "unit");
    text("unit_ne", "unitNe");
    text("description_en", "descriptionEn");
    text("description_ne", "descriptionNe");

    if (has("category") && cell(r.cells, "category") !== "") {
      const found = categoryByKey.get(cell(r.cells, "category").toLowerCase());
      if (found) set.categoryId = found.id;
      else errors.push(`Category: no category called “${cell(r.cells, "category")}”. Use its URL name or English name.`);
    } else if (has("category")) errors.push("Category is required.");

    if (has("price_npr")) {
      const v = check<number | null>("price", cell(r.cells, "price_npr"));
      if ("error" in v) errors.push(labelled("price_npr", v.error));
      else set.estimatedPricePaisa = v.value === null ? null : Math.round(v.value * 100);
    }
    if (has("min_order")) {
      const v = check<number | null>("minOrderQty", cell(r.cells, "min_order"));
      if ("error" in v) errors.push(labelled("min_order", v.error));
      else set.minOrderQty = v.value;
    }

    const flag = (c: Column, field: "realPrice" | "inStock" | "cartBlocked" | "availableForExport") => {
      if (!has(c)) return;
      const v = cell(r.cells, c).toLowerCase();
      if (v === "") return;
      if (YES.has(v)) set[field] = true;
      else if (NO.has(v)) set[field] = false;
      else errors.push(`${LABEL[c]}: enter yes or no.`);
    };
    flag("real_price", "realPrice");
    flag("in_stock", "inStock");
    flag("quote_only", "cartBlocked");
    flag("export", "availableForExport");

    if (has("status")) {
      const v = cell(r.cells, "status").toLowerCase();
      if (v === "published") set.status = "PUBLISHED";
      else if (v === "draft") set.status = "DRAFT";
      else if (v !== "") errors.push("Status: enter published or draft.");
    }
    if (has("sort_order")) {
      const v = cell(r.cells, "sort_order");
      if (/^\d{1,6}$/.test(v)) set.sortOrder = Number(v);
      else if (v !== "") errors.push("Order: enter a whole number like 10.");
    }

    if (errors.length) {
      rowErrors.push({ row: r.row, messages: errors });
      continue;
    }

    const name = set.nameEn ?? current?.nameEn ?? r.slug;
    if (!current) {
      const doc = { ...NEW_PRODUCT_DEFAULTS, ...set };
      rows.push({ row: r.row, slug: r.slug, name, kind: "create", changes: [] });
      writes.push({ kind: "create", id: new Types.ObjectId(), set: doc, oldPrice: null });
      continue;
    }

    // Keep only values that differ, and describe them for the preview.
    const before: Record<keyof ProductFields, string> = {
      slug: current.slug,
      nameEn: current.nameEn,
      nameNe: current.nameNe ?? "",
      categoryId: categorySlugById.get(current.categoryId.toString()) ?? "",
      unit: current.unit,
      unitNe: current.unitNe ?? "",
      estimatedPricePaisa: priceText(current.estimatedPricePaisa ?? null),
      realPrice: yesNo(current.realPrice ?? false),
      minOrderQty: qtyText(current.minOrderQty),
      descriptionEn: current.descriptionEn ?? "",
      descriptionNe: current.descriptionNe ?? "",
      inStock: yesNo(current.inStock),
      cartBlocked: yesNo(current.cartBlocked),
      availableForExport: yesNo(current.availableForExport),
      status: statusText(current.status),
      sortOrder: String(current.sortOrder),
    };
    const after = (field: keyof ProductFields, v: unknown): string =>
      field === "categoryId"
        ? (categorySlugById.get(String(v)) ?? "")
        : field === "estimatedPricePaisa"
          ? priceText(v as number | null)
          : field === "status"
            ? statusText(v as string)
            : typeof v === "boolean"
              ? yesNo(v)
              : v == null
                ? ""
                : String(v);
    const columnOf: Record<keyof ProductFields, string> = {
      slug: LABEL.url_name,
      nameEn: LABEL.name_en,
      nameNe: LABEL.name_ne,
      categoryId: LABEL.category,
      unit: LABEL.unit,
      unitNe: LABEL.unit_ne,
      estimatedPricePaisa: LABEL.price_npr,
      realPrice: LABEL.real_price,
      minOrderQty: LABEL.min_order,
      descriptionEn: LABEL.description_en,
      descriptionNe: LABEL.description_ne,
      inStock: LABEL.in_stock,
      cartBlocked: LABEL.quote_only,
      availableForExport: LABEL.export,
      status: LABEL.status,
      sortOrder: LABEL.sort_order,
    };

    const changed: Partial<ProductFields> = {};
    const changes: ImportChange[] = [];
    for (const [field, value] of Object.entries(set) as [keyof ProductFields, unknown][]) {
      const to = after(field, value);
      if (to === before[field]) continue;
      (changed as Record<string, unknown>)[field] = value;
      changes.push({ column: columnOf[field], from: before[field], to });
    }

    if (changes.length === 0) {
      rows.push({ row: r.row, slug: r.slug, name, kind: "unchanged", changes });
    } else {
      rows.push({ row: r.row, slug: r.slug, name, kind: "update", changes });
      writes.push({ kind: "update", id: current._id, set: changed, oldPrice: current.estimatedPricePaisa ?? null });
    }
  }

  const count = (k: PlannedRow["kind"]) => rows.filter((r) => r.kind === k).length;
  return {
    plan: {
      ok: true,
      columns: COLUMN_KEYS.filter(has),
      rows,
      rowErrors,
      counts: { create: count("create"), update: count("update"), unchanged: count("unchanged") },
    },
    writes,
  };
}

export type ImportResult =
  | { ok: true; created: number; updated: number }
  | { ok: false; plan: ImportPlan };

/**
 * Re-reads and re-checks the file, then saves every row in one transaction, with a
 * price-history entry for each price that changed (FR-09) and one audit entry.
 * Refuses if any row has an error, so nothing is half imported.
 */
export async function applyImport(bytes: ArrayBuffer, adminId: string, fileName: string): Promise<ImportResult> {
  const { plan, writes } = await buildPlan(bytes);
  if (!plan.ok || plan.rowErrors.length > 0) return { ok: false, plan };

  const created = writes.filter((w) => w.kind === "create").length;
  const updated = writes.length - created;
  if (writes.length === 0) return { ok: true, created: 0, updated: 0 };

  const priceChanges = writes
    .filter((w) => "estimatedPricePaisa" in w.set && (w.kind === "update" || w.set.estimatedPricePaisa !== null))
    .map((w) => ({ productId: w.id, oldPricePaisa: w.oldPrice, newPricePaisa: w.set.estimatedPricePaisa ?? null, changedById: adminId }));

  await mongoose.connection.transaction(async (session) => {
    await ProductModel.bulkWrite(
      writes.map((w) =>
        w.kind === "create"
          ? { insertOne: { document: { _id: w.id, ...w.set, images: [] } } }
          : { updateOne: { filter: { _id: w.id }, update: { $set: w.set } } },
      ),
      { session, ordered: true },
    );
    if (priceChanges.length) await PriceChangeModel.insertMany(priceChanges, { session });
    await AuditLogModel.create(
      [
        {
          actorId: adminId,
          action: "product.import",
          entity: "Product",
          entityId: "import",
          data: { fileName, created, updated, priceChanges: priceChanges.length },
        },
      ],
      { session },
    );
  });

  return { ok: true, created, updated };
}

/** Every product as CSV, in the import format, ordered by category then display order. */
export async function exportProductsCsv(): Promise<string> {
  await connectDb();
  const [categories, products] = await Promise.all([
    CategoryModel.find().select("slug sortOrder nameEn").lean(),
    ProductModel.find().lean(),
  ]);
  const category = new Map(categories.map((c) => [c._id.toString(), c]));
  products.sort((a, b) => {
    const ca = category.get(a.categoryId.toString());
    const cb = category.get(b.categoryId.toString());
    return (
      (ca?.sortOrder ?? 0) - (cb?.sortOrder ?? 0) ||
      (ca?.nameEn ?? "").localeCompare(cb?.nameEn ?? "") ||
      a.sortOrder - b.sortOrder ||
      a.nameEn.localeCompare(b.nameEn)
    );
  });

  const rows = products.map((p) => [
    p.slug,
    p.nameEn,
    p.nameNe ?? "",
    category.get(p.categoryId.toString())?.slug ?? "",
    p.unit,
    p.unitNe ?? "",
    priceText(p.estimatedPricePaisa ?? null),
    yesNo(p.realPrice ?? false),
    qtyText(p.minOrderQty),
    p.descriptionEn ?? "",
    p.descriptionNe ?? "",
    yesNo(p.inStock),
    yesNo(p.cartBlocked),
    yesNo(p.availableForExport),
    statusText(p.status),
    String(p.sortOrder),
  ]);
  return toCsv([[...COLUMN_KEYS], ...rows]);
}

/** Header plus one example row, for a first import. */
export function templateCsv(): string {
  return toCsv([
    [...COLUMN_KEYS],
    ["basmati-rice-25kg", "Basmati Rice 25 kg", "बासमती चामल २५ केजी", "grocery", "bag", "बोरा", "3250", "no", "10", "Long-grain aged basmati.", "", "yes", "no", "no", "draft", "10"],
  ]);
}
