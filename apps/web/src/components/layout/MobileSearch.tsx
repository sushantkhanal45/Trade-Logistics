"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";

/**
 * Phones: a search button in the logo row. It opens the search box just below the header
 * and focuses it; Escape, the close button, a tap outside or a search closes it again.
 */
export function MobileSearch({
  inputId,
  labels,
  children,
}: {
  /** The search input inside `children`, focused on open. */
  inputId: string;
  labels: { open: string; close: string };
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    document.getElementById(inputId)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, inputId]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? labels.close : labels.open}
        className="grid size-11 place-items-center rounded-full text-foreground transition-colors duration-200 hover:bg-muted"
      >
        {open ? (
          <X aria-hidden className="size-5" strokeWidth={1.75} />
        ) : (
          <Search aria-hidden className="size-5" strokeWidth={1.75} />
        )}
      </button>
      <div
        ref={panel}
        id={panelId}
        hidden={!open}
        // A search or a picked suggestion leaves the page; close so it isn't open on the next one.
        onSubmitCapture={() => setOpen(false)}
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className="absolute inset-x-0 top-full border-b border-border bg-card py-3 shadow-(--shadow-float)"
      >
        <div className="shell">{children}</div>
      </div>
    </>
  );
}
