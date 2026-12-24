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

/**
 * DEMO PHOTOS ONLY: Wikimedia Commons links, shown until Cloudinary and the client's own
 * photos are in place. Most need the author credited, which the site does not do, so they
 * must not go live. Re-running the seed resets each demo product's photos to these.
 */
const demoPhotos: Record<string, [url: string, width: number, height: number]> = {
  "basmati-rice-25kg": ["https://upload.wikimedia.org/wikipedia/commons/0/07/Khyma_and_Basmati_rice.jpg", 640, 420],
  "masoor-dal": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/3_types_of_lentil.jpg/960px-3_types_of_lentil.jpg", 960, 540],
  "mustard-oil-15l": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Mustard.png/960px-Mustard.png", 960, 555],
  "wheat-flour-50kg": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/Atta_flour.jpg/960px-Atta_flour.jpg", 960, 725],
  "potato": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Patates.jpg/960px-Patates.jpg", 960, 624],
  "onion": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Mixed_onions.jpg/960px-Mixed_onions.jpg", 960, 960],
  "cement-opc-50kg": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Portland_Cement_Bags.jpg/960px-Portland_Cement_Bags.jpg", 960, 727],
  "tmt-bar-12mm": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/A_bunch_of_rebar.jpg/960px-A_bunch_of_rebar.jpg", 960, 746],
  "floor-tiles-600": ["https://upload.wikimedia.org/wikipedia/commons/0/07/Chinese_porcelain_tiles%2C_Cochin_synagogue.jpg", 640, 480],
  "led-bulb-9w": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Led-lampa.jpg/960px-Led-lampa.jpg", 960, 640],
  "copper-wire-2-5mm": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Lautsprecherkabel_Makro_nah.jpg/960px-Lautsprecherkabel_Makro_nah.jpg", 960, 1440],
  "cotton-shirting": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Rouleaux_de_tissu.jpg/960px-Rouleaux_de_tissu.jpg", 960, 747],
  "school-notebook": ["https://upload.wikimedia.org/wikipedia/commons/e/ea/Notebooks.jpg", 1280, 960],
  "angle-grinder": ["https://upload.wikimedia.org/wikipedia/commons/d/db/AngleGrinder.jpg", 1076, 646],
  "steam-coal": ["https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Bituminous_Coal.JPG/960px-Bituminous_Coal.JPG", 960, 640],
};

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
          unitNe: p.unitNe,
          estimatedPricePaisa: p.price != null ? p.price * 100 : null,
          minOrderQty: p.minQty ?? null,
          inStock: p.inStock ?? true,
          status: "PUBLISHED",
          sortOrder: i,
          images: demoPhotos[p.slug] ? [{ publicId: demoPhotos[p.slug][0], width: demoPhotos[p.slug][1], height: demoPhotos[p.slug][2] }] : [],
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
