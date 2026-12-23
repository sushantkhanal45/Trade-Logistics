"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Download, FileText, Info } from "lucide-react";
import { formatNpr } from "@/lib/format";
import { estimateImage, estimateMessage, quantityText, type Estimate } from "./estimate";

type Labels = {
  estimateFor: string;
  shareTitle: string;
  shareText: string;
  shareWhatsApp: string;
  download: string;
  downloading: string;
  sendForm: string;
  sendFormHint: string;
};

/**
 * The cart as an invoice-style estimate (never called a bill), for buyers who want to talk
 * before paying: share it on WhatsApp, download it as an image, or send it with the
 * contact form.
 */
export function EstimateCard({
  estimate,
  labels: l,
  whatsappNumber,
  formHref,
}: {
  estimate: Estimate;
  labels: Labels;
  /** Main WhatsApp number; without one, WhatsApp opens so the buyer picks the chat. */
  whatsappNumber: string | null;
  formHref: string;
}) {
  const { text: t, locale } = estimate;
  const [busy, setBusy] = useState(false);
  const digits = (whatsappNumber ?? "").replace(/\D/g, "");
  const waHref = `https://wa.me/${digits}?text=${encodeURIComponent(estimateMessage(estimate))}`;

  async function download() {
    setBusy(true);
    try {
      const blob = await estimateImage(estimate);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `estimate-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="estimate-title" className="space-y-4">
      <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div aria-hidden className="h-1.5 bg-primary" />
        {/* Watermark, so the estimate is never mistaken for a bill. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 grid place-items-center text-5xl font-bold whitespace-nowrap tracking-widest text-primary/[0.05] uppercase select-none [transform:rotate(-24deg)]"
        >
          {t.estimateTitle}
        </span>

        <div className="relative p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Image src="/brand/logo.png" alt="" width={44} height={44} className="size-11 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm leading-tight font-semibold">{estimate.firmName}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{estimate.address}</p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <h2 id="estimate-title" className="font-sans text-lg font-bold tracking-wider text-primary uppercase">
                {t.estimateTitle}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t.estimateDate}: {estimate.date}
              </p>
            </div>
          </div>
          <p className="sr-only">{l.estimateFor}</p>

          <table className="mt-5 w-full text-sm">
            <thead>
              <tr className="border-b-2 border-foreground text-xs tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="pb-2 text-left font-semibold">
                  {t.colItem}
                </th>
                <th scope="col" className="pb-2 text-right font-semibold">
                  {t.colAmount}
                </th>
              </tr>
            </thead>
            <tbody>
              {estimate.lines.map((line, i) => (
                <tr key={i} className="border-b border-border align-top">
                  <td className="py-3 pr-3">
                    <p className="font-medium">{line.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {quantityText(line, locale)}
                      {line.rate !== null && ` × ${formatNpr(line.rate, locale)}`}
                    </p>
                  </td>
                  <td className="py-3 text-right whitespace-nowrap tabular-nums">
                    {line.rate === null ? (
                      <span className="text-xs text-muted-foreground">{t.priceOnRequest}</span>
                    ) : (
                      <span className="font-semibold">{formatNpr(line.amount, locale)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 flex items-baseline justify-between gap-3 rounded-md bg-muted px-4 py-3">
            <p className="font-semibold">{t.estimatedTotal}</p>
            <p className="text-xl font-bold tabular-nums">{formatNpr(estimate.total, locale)}</p>
          </div>

          <p className="mt-4 flex gap-2.5 border-l-4 border-brass bg-brass/10 px-3 py-2.5 text-xs leading-relaxed">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brass-deep" strokeWidth={2} />
            {t.estimateNotice}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <p className="font-semibold">{l.shareTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{l.shareText}</p>
        <div className="mt-4 grid gap-3">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-center gap-2 rounded-md bg-whatsapp px-4 font-semibold text-foreground transition duration-200 hover:brightness-95"
          >
            <WhatsAppIcon />
            {l.shareWhatsApp}
          </a>
          <button
            type="button"
            onClick={download}
            disabled={busy}
            className="flex h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 font-semibold transition-colors duration-200 hover:border-primary hover:text-primary disabled:opacity-60"
          >
            <Download aria-hidden className="size-4" strokeWidth={2} />
            {busy ? l.downloading : l.download}
          </button>
          <Link
            href={formHref}
            className="flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-4 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
          >
            <FileText aria-hidden className="size-4" strokeWidth={2} />
            {l.sendForm}
          </Link>
          <p className="text-center text-xs text-muted-foreground">{l.sendFormHint}</p>
        </div>
      </div>
    </section>
  );
}

function WhatsAppIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88a9.83 9.83 0 0 1 9.88 9.89c0 5.45-4.44 9.88-9.89 9.88m8.41-18.3A11.81 11.81 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.9a11.82 11.82 0 0 0-3.48-8.41" />
    </svg>
  );
}
