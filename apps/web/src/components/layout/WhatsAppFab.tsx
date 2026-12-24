"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { whatsappLink } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import { WhatsAppIcon } from "./WhatsAppIcon";

/**
 * Controls the button must never sit on top of (PRD FR-04: cart, checkout and payment
 * buttons). They carry this attribute; the button steps aside while one is under it.
 */
const AVOID = "[data-fab-avoid]";
/** Room kept clear around the button, in CSS pixels. */
const CLEARANCE = 8;

/**
 * True while any marked control overlaps the button's box (plus clearance). The box is
 * taken at full size, around the button's centre, so that the smaller faded button
 * doesn't reappear while a control is still at its edge.
 */
function overlapsControl(fab: HTMLElement): boolean {
  const r = fab.getBoundingClientRect();
  const x = (r.left + r.right) / 2;
  const y = (r.top + r.bottom) / 2;
  const halfW = fab.offsetWidth / 2 + CLEARANCE;
  const halfH = fab.offsetHeight / 2 + CLEARANCE;
  const [left, right, top, bottom] = [x - halfW, x + halfW, y - halfH, y + halfH];
  for (const el of document.querySelectorAll(AVOID)) {
    const c = el.getBoundingClientRect();
    if (c.width === 0 || c.height === 0) continue; // display: none
    if (c.left < right && c.right > left && c.top < bottom && c.bottom > top) return true;
  }
  return false;
}

/**
 * Floating WhatsApp button on every page (PRD FR-04, confirmed by client).
 * Until the business number is configured it links to the contact page.
 *
 * It fades out while an Add to cart, quantity, checkout or payment control scrolls under
 * it, and comes back once the control has passed. It stays in the accessibility tree
 * while faded, and shows again whenever it has keyboard focus. It is hidden while the
 * phone menu is open, which makes the page behind it inert (SiteNav).
 */
export function WhatsAppFab({
  locale,
  number,
  label,
  greeting,
}: {
  locale: Locale;
  /** The main WhatsApp number from Admin → Settings, or null while none is set. */
  number: string | null;
  label: string;
  greeting: string;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [blocking, setBlocking] = useState(false);

  useEffect(() => {
    const fab = ref.current;
    if (!fab) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      setBlocking(overlapsControl(fab));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Content that loads after the page (the cart, the checkout form) moves controls without a
    // scroll, and so does a new page; either way the body changes size.
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resize.disconnect();
    };
  }, []);

  const href = whatsappLink(number, greeting);
  const className = cn(
    "fixed bottom-5 right-5 z-50 grid print:hidden inert:hidden size-14 place-items-center rounded-full bg-whatsapp text-white shadow-lg shadow-black/10 transition-[opacity,scale] duration-200 hover:scale-105 focus-visible:outline-offset-4 md:bottom-8 md:right-8",
    blocking && "pointer-events-none scale-90 opacity-0 focus-visible:pointer-events-auto focus-visible:scale-100 focus-visible:opacity-100",
  );
  const icon = <WhatsAppIcon className="size-7" />;

  if (!href) {
    return (
      <Link ref={ref} href={`/${locale}/contact`} aria-label={label} className={className}>
        {icon}
      </Link>
    );
  }

  return (
    <a ref={ref} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={className}>
      {icon}
    </a>
  );
}
