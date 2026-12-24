/**
 * Demo products added by the seed so the site has something to show before the
 * client's real list arrives. Admin > Products > Import / export removes them in one
 * step once real products are in. Prices are invented.
 */
export type DemoProduct = {
  slug: string;
  category: string;
  nameEn: string;
  nameNe: string;
  unit: string;
  unitNe: string;
  /** NPR per unit */
  price?: number;
  minQty?: number;
  inStock?: boolean;
  descriptionEn: string;
};

export const DEMO_PRODUCTS: readonly DemoProduct[] = [
  { slug: "basmati-rice-25kg", category: "grocery", nameEn: "Basmati Rice", nameNe: "बासमती चामल", unit: "25 kg bag", unitNe: "२५ केजी बोरा", price: 3200, descriptionEn: "Long-grain basmati rice in a 25 kg bag." },
  { slug: "masoor-dal", category: "grocery", nameEn: "Masoor Dal", nameNe: "मसुरो दाल", unit: "kg", unitNe: "केजी", price: 165, minQty: 5, descriptionEn: "Red lentils, sold by the kilogram." },
  { slug: "mustard-oil-15l", category: "grocery", nameEn: "Mustard Oil", nameNe: "तोरीको तेल", unit: "15 L tin", unitNe: "१५ लिटर टिन", price: 3900, descriptionEn: "Cold-pressed mustard oil in a 15 litre tin." },
  { slug: "wheat-flour-50kg", category: "grocery", nameEn: "Wheat Flour (Atta)", nameNe: "पीठो (आटा)", unit: "50 kg bag", unitNe: "५० केजी बोरा", descriptionEn: "Whole wheat flour for wholesale buyers." },
  { slug: "potato", category: "fruits-vegetables", nameEn: "Potato", nameNe: "आलु", unit: "kg", unitNe: "केजी", price: 45, minQty: 10, descriptionEn: "Fresh potatoes, minimum 10 kg." },
  { slug: "onion", category: "fruits-vegetables", nameEn: "Onion", nameNe: "प्याज", unit: "kg", unitNe: "केजी", price: 70, minQty: 10, inStock: false, descriptionEn: "Red onions, minimum 10 kg." },
  { slug: "cement-opc-50kg", category: "construction", nameEn: "OPC Cement", nameNe: "ओपीसी सिमेन्ट", unit: "50 kg bag", unitNe: "५० केजी बोरा", price: 830, minQty: 10, descriptionEn: "Ordinary Portland cement, 50 kg bag." },
  { slug: "tmt-bar-12mm", category: "construction", nameEn: "TMT Bar 12 mm", nameNe: "टीएमटी डन्डी १२ मिमि", unit: "kg", unitNe: "केजी", price: 98, minQty: 100, descriptionEn: "Reinforcement steel bar, 12 mm." },
  { slug: "floor-tiles-600", category: "construction", nameEn: "Floor Tiles 600×600", nameNe: "भुइँ टायल ६००×६००", unit: "box", unitNe: "बक्स", descriptionEn: "Vitrified floor tiles, ask for designs and price." },
  { slug: "led-bulb-9w", category: "electrical", nameEn: "LED Bulb 9 W", nameNe: "एलईडी बल्ब ९ वाट", unit: "piece", unitNe: "थान", price: 180, descriptionEn: "Energy-saving 9 W LED bulb." },
  { slug: "copper-wire-2-5mm", category: "electrical", nameEn: "Copper Wire 2.5 mm²", nameNe: "तामाको तार २.५ मिमि²", unit: "90 m coil", unitNe: "९० मिटर रोल", price: 4200, descriptionEn: "House wiring cable, 90 m coil." },
  { slug: "cotton-shirting", category: "textiles", nameEn: "Cotton Shirting Fabric", nameNe: "सुती सर्टिङ कपडा", unit: "metre", unitNe: "मिटर", price: 220, minQty: 20, descriptionEn: "Plain cotton fabric by the metre." },
  { slug: "school-notebook", category: "stationery", nameEn: "School Notebook (200 pages)", nameNe: "स्कुल कपी (२०० पेज)", unit: "dozen", unitNe: "दर्जन", price: 960, descriptionEn: "Ruled notebooks, sold by the dozen." },
  { slug: "angle-grinder", category: "machinery", nameEn: "Angle Grinder 100 mm", nameNe: "एङ्गल ग्राइन्डर १०० मिमि", unit: "piece", unitNe: "थान", price: 4500, descriptionEn: "Electric angle grinder for workshops." },
  { slug: "steam-coal", category: "fuel-coal", nameEn: "Steam Coal", nameNe: "कोइला", unit: "tonne", unitNe: "टन", descriptionEn: "Industrial coal. Ask for availability and price." },
];

export const DEMO_PRODUCT_SLUGS: readonly string[] = DEMO_PRODUCTS.map((p) => p.slug);
