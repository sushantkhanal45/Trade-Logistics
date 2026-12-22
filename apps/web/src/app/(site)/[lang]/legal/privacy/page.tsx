import { getDictionary } from "@/i18n/dictionaries";
import { TextSections } from "@/components/content/PageIntro";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/legal/privacy", title: dict.legal.privacy.title });
}

export default async function PrivacyPage() {
  const dict = await getDictionary();
  const t = dict.legal.privacy;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{t.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{t.updated}</p>
      <div className="mt-10">
        <TextSections sections={t.sections} />
      </div>
    </div>
  );
}
