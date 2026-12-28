import { Suspense } from "react";
import { saveContactNumbers, savePaymentQr, saveSocialLinks } from "@/actions/admin/settings";
import { requireAdmin } from "@/lib/auth/dal";
import { getPaymentQrSetting } from "@/lib/order";
import { getContactNumbers, getSocialLinks } from "@/lib/contact";
import { formatNepalDateTime } from "@/lib/format";
import { listPushDevices, pushConfigured } from "@/lib/push";
import { ContactNumbersForm } from "@/components/admin/ContactNumbersForm";
import { PaymentQrForm } from "@/components/admin/PaymentQrForm";
import { PushDevices } from "@/components/admin/PushDevices";
import { SocialLinksForm } from "@/components/admin/SocialLinksForm";
import { Section } from "@/components/admin/leads";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { SettingsBack, SettingsList, SettingsTabs } from "@/components/admin/SettingsNav";

export const metadata = { title: "Settings | Admin" };

/** One part of the page: always shown on desktop (below the sticky tabs), only when opened on phones. */
const part = "hidden scroll-mt-16 target:block md:mt-8 md:block";

export default function SettingsPage() {
  return (
    // Phones: a list of the parts, and only the opened part (the URL's #id) is shown. See SettingsNav.
    <div className="group/settings max-w-[860px]">
      <div className="max-md:group-has-[:target]/settings:hidden">
        <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-muted-foreground">
          Your contact numbers, social media pages, the details buyers see when they pay, and where order alerts go.
        </p>
      </div>
      <SettingsTabs />
      <SettingsList />
      {/* The wrappers with the ids are outside Suspense, so a link to a part works while it loads. */}
      <div id="numbers" className={part}>
        <SettingsBack />
        <Suspense fallback={<ContentSkeleton />}>
          <ContactSettings />
        </Suspense>
      </div>
      <div id="social" className={part}>
        <SettingsBack />
        <Suspense fallback={<ContentSkeleton />}>
          <SocialSettings />
        </Suspense>
      </div>
      <div id="payment" className={part}>
        <SettingsBack />
        <Suspense fallback={<ContentSkeleton />}>
          <PaymentSettings />
        </Suspense>
      </div>
      <div id="alerts" className={part}>
        <SettingsBack />
        <Suspense fallback={<ContentSkeleton />}>
          <AlertSettings />
        </Suspense>
      </div>
    </div>
  );
}

async function ContactSettings() {
  await requireAdmin();
  const numbers = await getContactNumbers();

  return (
    <Section title="Phone and WhatsApp numbers">
      <p className="mb-5 text-sm text-muted-foreground">
        All numbers are listed on the contact page. Every WhatsApp button on the site (chat button, product, cart,
        contact and order messages) opens a chat with the <span className="font-medium text-foreground">main</span> number, so
        orders and payment messages arrive in one place. Up to three numbers. Those that take calls are shown at the top of
        every page on a computer, and phones call the main one from the chat button.
      </p>
      <ContactNumbersForm action={saveContactNumbers} current={numbers} />
    </Section>
  );
}

async function SocialSettings() {
  await requireAdmin();
  const links = await getSocialLinks();

  return (
    <Section title="Social media">
      <p className="mb-5 text-sm text-muted-foreground">
        Icons for these pages appear in the footer of every page and on the contact page. Paste the link to the page, or
        type the @username. Leave a field empty to hide that icon.
      </p>
      <SocialLinksForm action={saveSocialLinks} current={links} />
    </Section>
  );
}

async function PaymentSettings() {
  // getPaymentQrSetting is public data for buyers; the editing screen is admin only.
  await requireAdmin();
  const setting = await getPaymentQrSetting();

  return (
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
  );
}

async function AlertSettings() {
  await requireAdmin();
  const devices = await listPushDevices();

  return (
    <Section title="Order alerts">
      <PushDevices
        configured={pushConfigured()}
        devices={devices.map((d) => ({
          id: d.id,
          endpoint: d.endpoint,
          device: d.device,
          added: formatNepalDateTime(new Date(d.addedAt), "en"),
          lastAlert: d.lastSentAt ? formatNepalDateTime(new Date(d.lastSentAt), "en") : null,
          otherKeys: d.otherKeys,
        }))}
      />
    </Section>
  );
}
