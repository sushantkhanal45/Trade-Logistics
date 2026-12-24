"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MessageCircle, MessageSquareText, Phone, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { WhatsAppIcon } from "./WhatsAppIcon";

/**
 * Floating chat button on every page (PRD FR-04: WhatsApp from anywhere). It opens the three
 * ways to reach the firm as pills floating above it: call, WhatsApp and the contact form.
 * Call and WhatsApp are left out while no number is set in Admin → Settings.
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
    <div
      ref={root}
      className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-end gap-3 md:right-8 md:bottom-8 print:hidden"
    >
      <ul
        id={menuId}
        aria-label={labels.title}
        // Rendered while closed so it can slide in; inert keeps it out of reach until then.
        inert={!open}
        className={cn(
          "flex flex-col items-end gap-2.5 transition-[opacity,transform,visibility] duration-200 motion-reduce:transition-none",
          open ? "visible translate-y-0 opacity-100" : "pointer-events-none invisible translate-y-3 opacity-0",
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
        className="grid size-14 place-items-center rounded-full bg-primary text-on-primary shadow-xl shadow-black/25 ring-2 ring-brass-light/70 transition-[transform,background-color] duration-200 hover:bg-primary-hover active:scale-95"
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
