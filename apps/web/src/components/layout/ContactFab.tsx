"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MessageCircle, MessageSquareText, Phone, X } from "lucide-react";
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
 * True while any marked control overlaps the round button's box (plus clearance). The box
 * is taken at full size, around the button's centre, so that the smaller faded button
 * doesn't reappear while a control is still at its edge. Only the button is measured: the
 * closed menu above it is invisible but still takes up space.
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
 * Floating chat button on every page (PRD FR-04: WhatsApp from anywhere). It opens the three
 * ways to reach the firm as pills floating above it: call, WhatsApp and the contact form.
 * Call and WhatsApp are left out while no number is set in Admin → Settings.
 *
 * While closed, the button fades out when an Add to cart, quantity, checkout or payment
 * control scrolls under it, and comes back once the control has passed. It stays in the
 * accessibility tree while faded, and shows again whenever it has keyboard focus. It is
 * hidden while the phone menu is open, which makes the page behind it inert (SiteNav).
 */
export function ContactFab({
  call,
  whatsapp,
  contact,
  labels,
}: {
  /** tel: link, or null. */
  call: string | null;
  /** wa.me link with a greeting, or null. */
  whatsapp: string | null;
  contact: string;
  labels: { open: string; close: string; title: string; call: string; whatsapp: string; contact: string };
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [blocking, setBlocking] = useState(false);

  useEffect(() => {
    const fab = button.current;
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
  // An open menu is the buyer's own doing, so it never fades.
  const faded = blocking && !open;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);
  const pill =
    "flex items-center gap-3 rounded-full bg-card py-2 pr-5 pl-2 text-sm font-semibold text-primary shadow-lg shadow-black/15 ring-1 ring-primary/10 transition-colors duration-200 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  const dot = (className: string, icon: ReactNode) => (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", className)}>{icon}</span>
  );

  return (
    // The box itself lets taps through: it spans the closed (invisible) menu above the
    // button, and the faded button's spot, where a shop button may lie underneath.
    <div
      ref={root}
      className="pointer-events-none fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-end gap-3 md:right-8 md:bottom-8 print:hidden inert:hidden"
    >
      <ul
        id={menuId}
        aria-label={labels.title}
        // Rendered while closed so it can slide in; inert keeps it out of reach until then.
        inert={!open}
        className={cn(
          "flex flex-col items-end gap-2.5 transition-[opacity,transform,visibility] duration-200 motion-reduce:transition-none",
          open ? "pointer-events-auto visible translate-y-0 opacity-100" : "pointer-events-none invisible translate-y-3 opacity-0",
        )}
      >
        {call && (
          <li>
            <a href={call} onClick={close} className={pill}>
              {dot("bg-primary text-on-primary", <Phone aria-hidden className="size-4" strokeWidth={2} />)}
              {labels.call}
            </a>
          </li>
        )}
        {whatsapp && (
          <li>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={close} className={pill}>
              {dot("bg-whatsapp text-white", <WhatsAppIcon className="size-5" />)}
              {labels.whatsapp}
            </a>
          </li>
        )}
        <li>
          <Link href={contact} onClick={close} className={pill}>
            {dot("bg-brass text-primary-hover", <MessageSquareText aria-hidden className="size-4" strokeWidth={2} />)}
            {labels.contact}
          </Link>
        </li>
      </ul>

      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? labels.close : labels.open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "pointer-events-auto grid size-14 place-items-center rounded-full bg-primary text-on-primary shadow-xl shadow-black/25 ring-2 ring-brass-light/70 transition-[opacity,scale,transform,background-color] duration-200 hover:bg-primary-hover active:scale-95",
          faded &&
            "pointer-events-none scale-90 opacity-0 focus-visible:pointer-events-auto focus-visible:scale-100 focus-visible:opacity-100",
        )}
      >
        {open ? (
          <X aria-hidden className="size-6" strokeWidth={2} />
        ) : (
          <MessageCircle aria-hidden className="size-6" strokeWidth={2} />
        )}
      </button>
    </div>
  );
}
