"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The hero's white action card: three tabs (find products, bulk quote, import & export).
 * Panels are rendered on the server and passed in. Follows the WAI-ARIA tabs pattern:
 * arrow keys, Home and End move between tabs.
 */
export function HeroActions({
  label,
  tabs,
}: {
  label: string;
  tabs: { label: string; panel: ReactNode }[];
}) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();

  const onKey = (e: KeyboardEvent) => {
    const last = tabs.length - 1;
    const to =
      e.key === "ArrowRight" ? (active === last ? 0 : active + 1)
      : e.key === "ArrowLeft" ? (active === 0 ? last : active - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : -1;
    if (to < 0) return;
    e.preventDefault();
    setActive(to);
    refs.current[to]?.focus();
  };

  return (
    <div className="overflow-hidden rounded-xl bg-card text-foreground shadow-[0_30px_60px_-24px_rgb(0_0_0/0.55)]">
      <div role="tablist" aria-label={label} onKeyDown={onKey} className="grid grid-cols-3 border-b border-border bg-muted">
        {tabs.map((tab, i) => (
          <button
            key={tab.label}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${id}-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className={cn(
              "relative min-h-12 px-2 py-3 text-center text-sm font-semibold leading-tight transition-colors duration-200",
              i === active ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            <span
              aria-hidden
              className={cn(
                "absolute inset-x-0 top-0 h-0.5 bg-primary transition-opacity duration-200",
                i === active ? "opacity-100" : "opacity-0",
              )}
            />
          </button>
        ))}
      </div>
      {tabs.map((tab, i) => (
        <div
          key={tab.label}
          id={`${id}-panel-${i}`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${i}`}
          hidden={i !== active}
          className="p-5 sm:p-6"
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
