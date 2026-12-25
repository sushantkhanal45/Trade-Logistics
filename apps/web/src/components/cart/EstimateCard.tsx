"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown, Download, FileText, Info } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatNpr } from "@/lib/format";
import { estimateImage, estimateMessage, quantityText, type Estimate } from "./estimate";

type Labels = {
  estimateFor: string;
  shareTitle: string;
  shareText: string;
  shareWhatsApp: string;
  download: string;
  downloading: string;
  downloadedToast: string;
  downloadFailed: string;
  sendForm: string;
  sendFormHint: string;
  downloadShort: string;
  sendFormShort: string;
  showLines: string;
  hideLines: string;
};

/**
 * The cart as an invoice-style estimate (never called a bill), with every way to go on:
 * checkout and pay now, or talk first by sharing it on WhatsApp, downloading it as an
 * image, or sending it with the contact form. One compact card, so it all fits on screen.
 */
export function EstimateCard({
  estimate,
  labels: l,
  whatsappNumber,
  formHref,
  checkout,
}: {
  estimate: Estimate;
  labels: Labels;
  /** Main WhatsApp number; without one, WhatsApp opens so the buyer picks the chat. */
  whatsappNumber: string | null;
  formHref: string;
  /** Shown when something in the cart can be paid for now. */
  checkout: { href: string; label: string; note: string } | null;
}) {
  const { text: t, locale } = estimate;
  const [busy, setBusy] = useState(false);
  // Phones show the items in the list above; the estimate's lines open on request there.
  const [linesOpen, setLinesOpen] = useState(false);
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
      toast.success(l.downloadedToast);
    } catch {
      toast.error(l.downloadFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="estimate-title" className="surface relative overflow-hidden shadow-sm">
      <div aria-hidden className="h-1 bg-primary" />
      {/* Watermark, so the estimate is never mistaken for a bill. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-10 grid h-48 place-items-center text-5xl font-bold whitespace-nowrap tracking-widest text-primary/[0.05] uppercase select-none [transform:rotate(-20deg)]"
      >
        {t.estimateTitle}
      </span>

      <div className="relative p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Image src="/brand/logo.png" alt="" width={36} height={36} className="size-9 shrink-0" />
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm leading-tight font-semibold">{estimate.firmName}</p>
              <p className="truncate text-xs text-muted-foreground">{estimate.address}</p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <h2 id="estimate-title" className="font-sans text-base font-bold tracking-wider text-primary uppercase">
              {t.estimateTitle}
            </h2>
            <p className="text-xs text-muted-foreground">{estimate.date}</p>
          </div>
        </div>
        <p className="sr-only">{l.estimateFor}</p>

        <button
          type="button"
          onClick={() => setLinesOpen((o) => !o)}
          aria-expanded={linesOpen}
          aria-controls="estimate-lines"
          className="mt-3 flex min-h-11 w-full items-center justify-between rounded-lg border border-border px-3 text-sm font-medium lg:hidden"
        >
          {linesOpen ? l.hideLines : l.showLines}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-200", linesOpen && "rotate-180")} />
        </button>
        <div
          id="estimate-lines"
          className={cn("mt-3 lg:block lg:max-h-[min(36vh,320px)] lg:overflow-y-auto", !linesOpen && "hidden")}
        >
          <table className="w-full text-sm">
            <thead className="sr-only lg:not-sr-only">
              <tr className="border-b border-foreground/70 text-[11px] tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="pb-1.5 text-left font-semibold">
                  {t.colItem}
                </th>
                <th scope="col" className="pb-1.5 text-right font-semibold">
                  {t.colAmount}
                </th>
              </tr>
            </thead>
            <tbody>
              {estimate.lines.map((line, i) => (
                <tr key={i} className="border-b border-border align-top last:border-0">
                  <td className="py-2 pr-3">
                    <p className="leading-snug font-medium">{line.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {quantityText(line, locale)}
                      {line.rate !== null && ` × ${formatNpr(line.rate, locale)}`}
                    </p>
                  </td>
                  <td className="py-2 text-right whitespace-nowrap tabular-nums">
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
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-3 rounded-lg bg-muted px-3 py-2.5">
          <p className="font-semibold">{t.estimatedTotal}</p>
          <p className="text-xl font-bold tabular-nums">{formatNpr(estimate.total, locale)}</p>
        </div>

        <p className="mt-3 flex gap-2 border-l-4 border-brass bg-brass/10 px-3 py-2 text-xs leading-relaxed">
          <Info aria-hidden className="mt-0.5 size-3.5 shrink-0 text-brass-deep" strokeWidth={2} />
          {t.estimateNotice}
        </p>

        {checkout && (
          <div className="mt-4">
            <Link href={checkout.href} data-fab-avoid className="btn btn-accent btn-lg w-full">
              {checkout.label}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
            <p className="mt-1.5 text-center text-xs text-muted-foreground">{checkout.note}</p>
          </div>
        )}

        <div className="mt-4 border-t border-border pt-4">
          <p className="text-sm font-semibold">{l.shareTitle}</p>
          <p className="text-xs text-muted-foreground">{l.shareText}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn col-span-2 bg-whatsapp text-foreground hover:brightness-95"
            >
              <WhatsAppIcon />
              {l.shareWhatsApp}
            </a>
            <button
              type="button"
              onClick={download}
              disabled={busy}
              aria-label={l.download}
              className="btn btn-outline btn-sm h-11 px-3"
            >
              <Download aria-hidden className="size-4 shrink-0" strokeWidth={2} />
              {busy ? l.downloading : l.downloadShort}
            </button>
            <Link href={formHref} title={l.sendFormHint} className="btn btn-outline btn-sm h-11 px-3">
              <FileText aria-hidden className="size-4 shrink-0" strokeWidth={2} />
              {l.sendFormShort}
            </Link>
          </div>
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
