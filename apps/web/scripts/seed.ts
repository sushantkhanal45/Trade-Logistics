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

type Demo = {
  slug: string;
  category: string;
  nameEn: string;
  nameNe: string;
  unit: string;
  /** NPR per unit */
  price?: number;
  minQty?: number;
  inStock?: boolean;
  descriptionEn: string;
};

const products: Demo[] = [
  { slug: "basmati-rice-25kg", category: "grocery", nameEn: "Basmati Rice", nameNe: "बासमती चामल", unit: "25 kg bag", price: 3200, descriptionEn: "Long-grain basmati rice in a 25 kg bag." },
  { slug: "masoor-dal", category: "grocery", nameEn: "Masoor Dal", nameNe: "मसुरो दाल", unit: "kg", price: 165, minQty: 5, descriptionEn: "Red lentils, sold by the kilogram." },
  { slug: "mustard-oil-15l", category: "grocery", nameEn: "Mustard Oil", nameNe: "तोरीको तेल", unit: "15 L tin", price: 3900, descriptionEn: "Cold-pressed mustard oil in a 15 litre tin." },
  { slug: "wheat-flour-50kg", category: "grocery", nameEn: "Wheat Flour (Atta)", nameNe: "पीठो (आटा)", unit: "50 kg bag", descriptionEn: "Whole wheat flour for wholesale buyers." },
  { slug: "potato", category: "fruits-vegetables", nameEn: "Potato", nameNe: "आलु", unit: "kg", price: 45, minQty: 10, descriptionEn: "Fresh potatoes, minimum 10 kg." },
  { slug: "onion", category: "fruits-vegetables", nameEn: "Onion", nameNe: "प्याज", unit: "kg", price: 70, minQty: 10, inStock: false, descriptionEn: "Red onions, minimum 10 kg." },
  { slug: "cement-opc-50kg", category: "construction", nameEn: "OPC Cement", nameNe: "ओपीसी सिमेन्ट", unit: "50 kg bag", price: 830, minQty: 10, descriptionEn: "Ordinary Portland cement, 50 kg bag." },
  { slug: "tmt-bar-12mm", category: "construction", nameEn: "TMT Bar 12 mm", nameNe: "टीएमटी डन्डी १२ मिमि", unit: "kg", price: 98, minQty: 100, descriptionEn: "Reinforcement steel bar, 12 mm." },
  { slug: "floor-tiles-600", category: "construction", nameEn: "Floor Tiles 600×600", nameNe: "भुइँ टायल ६००×६००", unit: "box", descriptionEn: "Vitrified floor tiles, ask for designs and price." },
  { slug: "led-bulb-9w", category: "electrical", nameEn: "LED Bulb 9 W", nameNe: "एलईडी बल्ब ९ वाट", unit: "piece", price: 180, descriptionEn: "Energy-saving 9 W LED bulb." },
  { slug: "copper-wire-2-5mm", category: "electrical", nameEn: "Copper Wire 2.5 mm²", nameNe: "तामाको तार २.५ मिमि²", unit: "90 m coil", price: 4200, descriptionEn: "House wiring cable, 90 m coil." },
  { slug: "cotton-shirting", category: "textiles", nameEn: "Cotton Shirting Fabric", nameNe: "सुती सर्टिङ कपडा", unit: "metre", price: 220, minQty: 20, descriptionEn: "Plain cotton fabric by the metre." },
  { slug: "school-notebook", category: "stationery", nameEn: "School Notebook (200 pages)", nameNe: "स्कुल कपी (२०० पेज)", unit: "dozen", price: 960, descriptionEn: "Ruled notebooks, sold by the dozen." },
  { slug: "angle-grinder", category: "machinery", nameEn: "Angle Grinder 100 mm", nameNe: "एङ्गल ग्राइन्डर १०० मिमि", unit: "piece", price: 4500, descriptionEn: "Electric angle grinder for workshops." },
  { slug: "steam-coal", category: "fuel-coal", nameEn: "Steam Coal", nameNe: "कोइला", unit: "tonne", descriptionEn: "Industrial coal. Ask for availability and price." },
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
