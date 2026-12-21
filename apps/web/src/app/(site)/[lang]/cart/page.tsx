import { ComingSoon } from "@/components/ComingSoon";
import { getDictionary } from "@/i18n/dictionaries";

export async function generateMetadata() {
  const dict = await getDictionary();
  return { title: dict.nav.cart };
}

export default async function Page() {
  const dict = await getDictionary();
  return <ComingSoon title={dict.nav.cart} text={dict.common.comingSoon} />;
}
