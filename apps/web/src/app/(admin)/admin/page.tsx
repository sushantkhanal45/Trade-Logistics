import { LayoutDashboard } from "lucide-react";

/** Admin dashboard placeholder. Login, products, prices, orders come in later milestones. */
export default function AdminHome() {
  return (
    <main className="mx-auto max-w-[1200px] px-6 py-16">
      <LayoutDashboard aria-hidden className="size-8 text-primary" strokeWidth={1.5} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Admin panel</h1>
      <p className="mt-2 text-muted-foreground">
        Coming next: secure login, products and estimated prices, orders and payment verification,
        invoices, quotes and inquiries.
      </p>
    </main>
  );
}
