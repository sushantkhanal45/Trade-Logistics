import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/ComingSoon";
import { categorySlugs, type CategorySlug } from "@/config/site";
import { getDictionary } from "@/i18n/dictionaries";

const isCategory = (v: string): v is CategorySlug =>
  (categorySlugs as readonly string[]).includes(v);

export async function generateStaticParams() {
  return categorySlugs.map((category) => ({ category }));
}

export default async function CategoryPage({ params }: PageProps<"/[lang]/products/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  const dict = await getDictionary();
  return <ComingSoon title={dict.categories[category]} text={dict.common.comingSoon} />;
}
