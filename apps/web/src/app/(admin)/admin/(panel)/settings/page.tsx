import { Suspense } from "react";
import { saveContactNumbers, savePaymentQr, saveSocialLinks } from "@/actions/admin/settings";
import { requireAdmin } from "@/lib/auth/dal";
import { getPaymentQrSetting } from "@/lib/order";
import { getContactNumbers, getSocialLinks } from "@/lib/contact";
import { ContactNumbersForm } from "@/components/admin/ContactNumbersForm";
import { PaymentQrForm } from "@/components/admin/PaymentQrForm";
import { SocialLinksForm } from "@/components/admin/SocialLinksForm";
import { Section } from "@/components/admin/leads";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";

export const metadata = { title: "Settings | Admin" };

export default function SettingsPage() {
  return (
    <div className="max-w-[860px]">
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
      <p className="mt-1 text-muted-foreground">Your contact numbers, social media pages, and the details buyers see when they pay.</p>
      <Suspense fallback={<ContentSkeleton />}>
        <ContactSettings />
      </Suspense>
      <Suspense fallback={<ContentSkeleton />}>
        <SocialSettings />
      </Suspense>
      <Suspense fallback={<ContentSkeleton />}>
        <PaymentSettings />
      </Suspense>
    </div>
  );
}

async function ContactSettings() {
  await requireAdmin();
  const numbers = await getContactNumbers();

  return (
    <div className="mt-8">
      <Section title="Phone and WhatsApp numbers">
        <p className="mb-5 text-sm text-muted-foreground">
          All numbers are listed on the contact page. Every WhatsApp button on the site (chat button, product, cart,
          contact and order messages) opens a chat with the <span className="font-medium text-foreground">main</span> number, so
          orders and payment messages arrive in one place.
        </p>
        <ContactNumbersForm action={saveContactNumbers} current={numbers} />
      </Section>
    </div>
  );
}

async function SocialSettings() {
  await requireAdmin();
  const links = await getSocialLinks();

  return (
    <div className="mt-8">
      <Section title="Social media">
        <p className="mb-5 text-sm text-muted-foreground">
          Icons for these pages appear in the footer of every page and on the contact page. Paste the link to the page, or
          type the @username. Leave a field empty to hide that icon.
        </p>
        <SocialLinksForm action={saveSocialLinks} current={links} />
      </Section>
    </div>
  );
}

async function PaymentSettings() {
  // getPaymentQrSetting is public data for buyers; the editing screen is admin only.
  await requireAdmin();
  const setting = await getPaymentQrSetting();

  return (
    <div className="mt-8">
      <Section title="Payment QR">
        <PaymentQrForm
          action={savePaymentQr}
          current={{
            imageUrl: setting.image ? `data:${setting.image.mime};base64,${setting.image.base64}` : null,
            bankName: setting.bankName ?? "",
            accountName: setting.accountName ?? "",
            accountNumber: setting.accountNumber ?? "",
          }}
        />
      </Section>
    </div>
  );
}
