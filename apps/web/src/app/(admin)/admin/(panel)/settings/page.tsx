import { Suspense } from "react";
import { savePaymentQr } from "@/actions/admin/settings";
import { requireAdmin } from "@/lib/auth/dal";
import { getPaymentQrSetting } from "@/lib/order";
import { PaymentQrForm } from "@/components/admin/PaymentQrForm";
import { Section } from "@/components/admin/leads";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";

export const metadata = { title: "Settings | Admin" };

export default function SettingsPage() {
  return (
    <div className="max-w-[860px]">
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
      <p className="mt-1 text-muted-foreground">Details buyers see when they pay.</p>
      <Suspense fallback={<ContentSkeleton />}>
        <PaymentSettings />
      </Suspense>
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
