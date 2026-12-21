import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/ComingSoon";
import { getDictionary } from "@/i18n/dictionaries";

const docs = ["privacy", "terms"] as const;

export async function generateStaticParams() {
  return docs.map((doc) => ({ doc }));
}

export default async function LegalPage({ params }: PageProps<"/[lang]/legal/[doc]">) {
  const { doc } = await params;
  if (doc !== "privacy" && doc !== "terms") notFound();
  const dict = await getDictionary();
  return <ComingSoon title={dict.footer[doc]} text={dict.common.comingSoon} />;
}
