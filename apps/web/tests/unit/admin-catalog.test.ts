/**
 * Catalogue admin against a real (in-memory) MongoDB: bulk import, product delete,
 * demo removal and category delete. Server Actions are called directly; the Next.js
 * pieces around them (session, cache tags, redirect, after) are replaced with stubs.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const ADMIN = { id: new Types.ObjectId().toString(), name: "Test Owner", email: "owner@test.local" };

class Redirect extends Error {
  constructor(readonly url: string) {
    super(`redirect ${url}`);
  }
}

vi.mock("@/lib/auth/dal", () => ({ requireAdmin: async () => ADMIN, getCurrentAdmin: async () => ADMIN }));
vi.mock("next/cache", () => ({ updateTag: vi.fn(), revalidatePath: vi.fn(), cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
// after() runs its callback straight away, so the Cloudinary cleanup can be checked.
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void fn() }));
vi.mock("@/lib/cloudinary", () => ({
  deletePhotos: vi.fn(async () => {}),
  photoUrl: (id: string) => `https://example.test/${id}`,
  productUploadTicket: () => null,
}));

const { updateTag } = await import("next/cache");
const { deletePhotos } = await import("@/lib/cloudinary");
const { applyImport, exportProductsCsv, planImport } = await import("@/lib/admin/product-import");
const { existingProductIds } = await import("@/lib/admin/products");
const { deleteProduct, removeDemoProducts } = await import("@/actions/admin/products");
const { deleteCategory } = await import("@/actions/admin/categories");
const { DEMO_PRODUCTS, DEMO_PRODUCT_SLUGS } = await import("@/lib/demo-products");
const { AuditLogModel, CategoryModel, PriceChangeModel, ProductModel } = await import("@/models");

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  process.env.MONGODB_URI = replSet.getUri("pitl_unit");
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
});

/** The demo catalogue, as the seed loads it. */
beforeEach(async () => {
  const { connectDb } = await import("@/lib/db");
  await connectDb();
  await mongoose.connection.dropDatabase();
  await Promise.all([CategoryModel.syncIndexes(), ProductModel.syncIndexes()]);
  const slugs = [...new Set(DEMO_PRODUCTS.map((p) => p.category))];
  const categories = await CategoryModel.insertMany(
    slugs.map((slug, i) => ({ slug, nameEn: slug === "machinery" ? "Machinery, Tools & Parts" : slug, sortOrder: i })),
  );
  const categoryId = new Map(categories.map((c) => [c.slug, c._id]));
  await ProductModel.insertMany(
    DEMO_PRODUCTS.map((p, i) => ({
      slug: p.slug,
      categoryId: categoryId.get(p.category),
      nameEn: p.nameEn,
      nameNe: p.nameNe,
      unit: p.unit,
      estimatedPricePaisa: p.price != null ? p.price * 100 : null,
      status: "PUBLISHED",
      sortOrder: i,
    })),
  );
  vi.clearAllMocks();
});

const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;
const redirectOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (err) {
    if (err instanceof Redirect) return err.url;
    throw err;
  }
  return null;
};

describe("bulk import", () => {
  it("exporting and importing the same file changes nothing", async () => {
    const plan = await planImport(bytes(await exportProductsCsv()));
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.rowErrors).toEqual([]);
    expect(plan.counts).toEqual({ create: 0, update: 0, unchanged: DEMO_PRODUCTS.length });
  });

  it("a url_name + price file updates prices only, with price history and one audit entry", async () => {
    const [a, b] = DEMO_PRODUCTS.filter((p) => p.price != null);
    const file = `url_name,price_npr\n${a.slug},1234.5\n${b.slug},\n`;

    const result = await applyImport(bytes(file), ADMIN.id, "prices.csv");
    expect(result).toEqual({ ok: true, created: 0, updated: 2 });

    const pa = await ProductModel.findOne({ slug: a.slug }).lean();
    expect(pa?.estimatedPricePaisa).toBe(123450);
    expect(pa?.nameEn).toBe(a.nameEn);
    expect((await ProductModel.findOne({ slug: b.slug }).lean())?.estimatedPricePaisa).toBeNull();
    expect(await PriceChangeModel.countDocuments()).toBe(2);
    expect(await AuditLogModel.countDocuments({ action: "product.import" })).toBe(1);
  });

  it("adds new products as drafts, with the slug made from the name and the category found by name", async () => {
    const file = "name_en,name_ne,category,unit,unit_ne,price_npr\nHex Bolt M10,बोल्ट,\"Machinery, Tools & Parts\",piece,थान,12\n";
    expect(await applyImport(bytes(file), ADMIN.id, "new.csv")).toEqual({ ok: true, created: 1, updated: 0 });

    const bolt = await ProductModel.findOne({ slug: "hex-bolt-m10" }).lean();
    expect(bolt).toMatchObject({ nameNe: "बोल्ट", unit: "piece", unitNe: "थान", status: "DRAFT", inStock: true, estimatedPricePaisa: 1200 });
    expect(await PriceChangeModel.countDocuments({ productId: bolt!._id })).toBe(1);
  });

  it("real_price says whether buyers see the price as real; a file without it leaves it alone", async () => {
    const [a, b] = DEMO_PRODUCTS.filter((p) => p.price != null);
    const set = `url_name,real_price\n${a.slug},yes\n${b.slug},\n`;
    expect(await applyImport(bytes(set), ADMIN.id, "real.csv")).toEqual({ ok: true, created: 0, updated: 1 });
    expect((await ProductModel.findOne({ slug: a.slug }).lean())?.realPrice).toBe(true);
    expect((await ProductModel.findOne({ slug: b.slug }).lean())?.realPrice).toBe(false);

    // A price-only file keeps it, and the export carries it: importing the export changes nothing.
    expect(await applyImport(bytes(`url_name,price_npr\n${a.slug},99\n`), ADMIN.id, "price.csv")).toMatchObject({ ok: true, updated: 1 });
    expect((await ProductModel.findOne({ slug: a.slug }).lean())?.realPrice).toBe(true);
    const roundTrip = await planImport(bytes(await exportProductsCsv()));
    expect(roundTrip.ok && roundTrip.counts).toEqual({ create: 0, update: 0, unchanged: DEMO_PRODUCTS.length });
    const plan = await planImport(bytes(`url_name,real_price\n${a.slug},no\n${b.slug},maybe\n`));
    if (!plan.ok) throw new Error("expected a plan");
    expect(plan.rows[0].changes).toEqual([{ column: "Real price", from: "yes", to: "no" }]);
    expect(plan.rowErrors).toEqual([{ row: 3, messages: ["Real price: enter yes or no."] }]);
  });

  it("reports every bad row by its spreadsheet row number and saves nothing", async () => {
    const before = await ProductModel.countDocuments();
    const file = [
      "url_name,name_en,category,unit,price_npr,in_stock",
      "brand-new,,grocery,kg,10,yes",
      "",
      `${DEMO_PRODUCTS[0].slug},Rice,nowhere,bag,abc,maybe`,
      "good-one,Good One,grocery,kg,10,yes",
    ].join("\n");

    const result = await applyImport(bytes(file), ADMIN.id, "bad.csv");
    expect(result.ok).toBe(false);
    if (result.ok || !result.plan.ok) throw new Error("expected row errors");
    expect(result.plan.rowErrors.map((e) => e.row)).toEqual([2, 4]);
    expect(result.plan.rowErrors[1].messages).toHaveLength(3);
    expect(await ProductModel.countDocuments()).toBe(before);
  });

  it("refuses a file that isn't UTF-8", async () => {
    const latin1 = new Uint8Array([...new TextEncoder().encode("name_en\n"), 0xe9]).buffer;
    const plan = await planImport(latin1);
    expect(plan.ok).toBe(false);
  });
});

describe("product delete", () => {
  it("removes the product, its price history and photos, and keeps an audit record", async () => {
    const product = await ProductModel.create({
      slug: "to-delete",
      categoryId: (await CategoryModel.findOne().lean())!._id,
      nameEn: "To delete",
      unit: "kg",
      images: [{ publicId: "pitl/products/abc", width: 800, height: 800 }],
    });
    await PriceChangeModel.create({ productId: product._id, oldPricePaisa: null, newPricePaisa: 100, changedById: ADMIN.id });

    expect(await redirectOf(deleteProduct(product._id.toString()))).toBe("/admin/products?deleted=1");
    expect(await ProductModel.exists({ _id: product._id })).toBeNull();
    expect(await PriceChangeModel.countDocuments({ productId: product._id })).toBe(0);
    expect(await AuditLogModel.findOne({ action: "product.delete" }).lean()).toMatchObject({ data: { slug: "to-delete" } });
    expect(deletePhotos).toHaveBeenCalledWith(["pitl/products/abc"]);
    expect(updateTag).toHaveBeenCalled();
    expect(await existingProductIds([product._id])).toEqual(new Set());
  });

  it("says so when the product is already gone", async () => {
    expect(await deleteProduct(new Types.ObjectId().toString())).toEqual({ status: "error", message: "This product no longer exists." });
  });
});

describe("demo removal", () => {
  it("removes only the demo products", async () => {
    const own = await ProductModel.create({
      slug: "real-product",
      categoryId: (await CategoryModel.findOne().lean())!._id,
      nameEn: "Real product",
      unit: "kg",
    });

    expect(await redirectOf(removeDemoProducts())).toBe(`/admin/products?demoRemoved=${DEMO_PRODUCTS.length}`);
    expect(await ProductModel.countDocuments({ slug: { $in: DEMO_PRODUCT_SLUGS } })).toBe(0);
    expect(await ProductModel.exists({ _id: own._id })).not.toBeNull();
  });
});

describe("category delete", () => {
  it("refuses while the category has products, and deletes it once it's empty", async () => {
    const category = await CategoryModel.findOne({ slug: DEMO_PRODUCTS[0].category }).lean();
    const id = category!._id.toString();

    const refused = await deleteCategory(id);
    expect(refused.status).toBe("error");
    expect(await CategoryModel.exists({ _id: id })).not.toBeNull();

    await ProductModel.deleteMany({ categoryId: category!._id });
    expect(await redirectOf(deleteCategory(id))).toBe("/admin/categories?deleted=1");
    expect(await CategoryModel.exists({ _id: id })).toBeNull();
  });
});
