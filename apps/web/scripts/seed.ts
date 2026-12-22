/**
 * Seed. Categories come from the registration certificates (PRD Section 4).
 * PRODUCTS AND PRICES BELOW ARE DEMO DATA ONLY: on the real database, run with
 * --categories-only so no demo products are added.
 *
 * Categories are only added when missing; an existing one (and anything the admin
 * changed in it) is left as it is, so the seed is safe to run again.
 *
 * Run: npm run db:seed -w @pitl/web                        (categories and demo products)
 *      npm run db:seed -w @pitl/web -- --categories-only   (real database)
 * Reads MONGODB_URI from .env.
 */
import { config } from "dotenv";
import mongoose from "mongoose";
import { CategoryModel, ProductModel } from "../src/models";
import { DEMO_PRODUCTS as products } from "../src/lib/demo-products";

config({ path: ".env" });

const categories = [
  { slug: "grocery", icon: "basket", nameEn: "Grocery & Grains", nameNe: "किराना तथा गल्ला" },
  { slug: "fruits-vegetables", icon: "sprout", nameEn: "Fruits & Vegetables", nameNe: "फलफूल तथा तरकारी" },
  { slug: "construction", icon: "hard-hat", nameEn: "Construction Materials", nameNe: "निर्माण सामग्री" },
  { slug: "electrical", icon: "cable", nameEn: "Electrical & Electronics", nameNe: "इलेक्ट्रिकल तथा इलेक्ट्रोनिक्स" },
  { slug: "textiles", icon: "shirt", nameEn: "Textiles, Garments & Footwear", nameNe: "कपडा, तयारी वस्त्र तथा जुत्ता" },
  { slug: "stationery", icon: "notebook", nameEn: "Stationery & Books", nameNe: "स्टेसनरी तथा पुस्तक" },
  { slug: "machinery", icon: "cog", nameEn: "Machinery, Tools & Parts", nameNe: "मेसिनरी, औजार तथा पार्टपुर्जा" },
  // Regulated goods: kept out of the cart until the client confirms (PRD FR-12).
  { slug: "fuel-coal", icon: "flame", nameEn: "Coal & Household Fuel", nameNe: "कोइला तथा घरायसी इन्धन", cartBlocked: true },
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (apps/web/.env)");
  await mongoose.connect(uri);
  await Promise.all([CategoryModel.syncIndexes(), ProductModel.syncIndexes()]);

  let added = 0;
  for (const [i, c] of categories.entries()) {
    const r = await CategoryModel.updateOne(
      { slug: c.slug },
      {
        $setOnInsert: {
          nameEn: c.nameEn,
          nameNe: c.nameNe,
          icon: c.icon,
          sortOrder: i,
          cartBlocked: c.cartBlocked ?? false,
        },
      },
      { upsert: true },
    );
    added += r.upsertedCount;
  }
  console.log(`Categories: ${added} added, ${categories.length - added} already there.`);
  if (process.argv.includes("--categories-only")) return;

  const bySlug = new Map((await CategoryModel.find().lean()).map((c) => [c.slug, c._id]));

  for (const [i, p] of products.entries()) {
    await ProductModel.updateOne(
      { slug: p.slug },
      {
        $set: {
          categoryId: bySlug.get(p.category)!,
          nameEn: p.nameEn,
          nameNe: p.nameNe,
          descriptionEn: p.descriptionEn,
          unit: p.unit,
          estimatedPricePaisa: p.price != null ? p.price * 100 : null,
          minOrderQty: p.minQty ?? null,
          inStock: p.inStock ?? true,
          status: "PUBLISHED",
          sortOrder: i,
        },
      },
      { upsert: true },
    );
  }

  console.log(`Demo products: ${products.length} added or reset.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
