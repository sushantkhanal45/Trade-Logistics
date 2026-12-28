"use client";

import { useEffect, useState } from "react";
import { BellRing, ChevronLeft, ChevronRight, Phone, QrCode, Share2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Parts of the settings page, in page order. Each part's wrapper on the page has this id.
 *
 * - Desktop: every part is shown, with tabs at the top that jump to them (SettingsTabs).
 * - Phones: the page is a list of the parts (SettingsList). Opening one shows only that part,
 *   like a phone's own settings. This works on the link's #id and the CSS :target state, so the
 *   phone's back button returns to the list and it works before any script has loaded.
 */
export const SETTINGS_PARTS: { id: string; label: string; hint: string; icon: LucideIcon }[] = [
  { id: "numbers", label: "Phone and WhatsApp", hint: "Contact numbers and the main WhatsApp number", icon: Phone },
  { id: "social", label: "Social media", hint: "Pages shown in the footer and on the contact page", icon: Share2 },
  { id: "payment", label: "Payment QR", hint: "The QR code and bank details buyers pay to", icon: QrCode },
  { id: "alerts", label: "Order alerts", hint: "Phones and computers told of new orders", icon: BellRing },
];

/** Set when a part is opened from the list, so "Settings" can step back to it instead of adding a step. */
let openedFromList = false;

/** Desktop: tabs that stay at the top while scrolling and highlight the part being read. */
export function SettingsTabs() {
  const [current, setCurrent] = useState(SETTINGS_PARTS[0].id);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      // The current part is the last one whose top has passed just under the tabs; at the very
      // bottom of the page it is the last part, which may be too short to reach that line.
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let id = SETTINGS_PARTS[0].id;
      for (const part of SETTINGS_PARTS) {
        const el = document.getElementById(part.id);
        if (el && el.getBoundingClientRect().top <= 140) id = part.id;
      }
      setCurrent(atBottom ? SETTINGS_PARTS[SETTINGS_PARTS.length - 1].id : id);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <nav aria-label="Settings" className="sticky top-0 z-20 -mx-10 mt-6 hidden gap-1 border-b border-border bg-background px-10 md:flex">
      {SETTINGS_PARTS.map((part) => (
        <a
          key={part.id}
          href={`#${part.id}`}
          aria-current={part.id === current ? "true" : undefined}
          onClick={() => setCurrent(part.id)}
          className={cn(
            "-mb-px inline-flex h-12 items-center border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
            part.id === current ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {part.label}
        </a>
      ))}
    </nav>
  );
}

/** Phones: the list of parts; hidden while one of them is open. */
export function SettingsList() {
  return (
    <nav
      aria-label="Settings"
      className="mt-6 overflow-hidden rounded-lg border border-border bg-card md:hidden group-has-[:target]/settings:hidden"
    >
      <ul>
        {SETTINGS_PARTS.map(({ id, label, hint, icon: Icon }) => (
          <li key={id} className="border-b border-border last:border-b-0">
            <a
              href={`#${id}`}
              onClick={() => {
                openedFromList = true;
              }}
              className="flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-muted active:bg-muted">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-primary">
                <Icon aria-hidden className="size-5" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{label}</span>
                <span className="block text-sm text-muted-foreground">{hint}</span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Phones: back from an open part to the list. Opened from the list, it is the browser's back step,
 * so the phone's back button doesn't reopen the part; opened from a link, it replaces the address.
 * Without script, the plain "#" link still shows the list.
 */
export function SettingsBack() {
  return (
    <a
      href="#"
      onClick={(e) => {
        e.preventDefault();
        if (openedFromList) {
          openedFromList = false;
          history.back();
        } else {
          location.replace("#");
        }
      }}
      className="-ml-1 mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary md:hidden">
      <ChevronLeft aria-hidden className="size-5" strokeWidth={2} />
      Settings
    </a>
  );
}
