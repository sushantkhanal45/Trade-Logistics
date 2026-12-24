"use client";

import { Minus, Plus } from "lucide-react";

export function QuantityStepper({
  value,
  min,
  onChange,
  labels,
  compact = false,
}: {
  value: number;
  min: number;
  onChange: (value: number) => void;
  labels: { decrease: string; increase: string; quantity: string };
  /** Smaller on desktop (still 44 px on touch screens), for the cart list. */
  compact?: boolean;
}) {
  const btn =
    (compact ? "size-11 sm:size-9 " : "size-11 ") +
    "grid place-items-center rounded-full text-foreground transition-colors duration-200 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div data-fab-avoid className="inline-flex items-center rounded-full border border-border bg-card">
      <button
        type="button"
        className={btn}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={labels.decrease}
      >
        <Minus aria-hidden className="size-4" strokeWidth={1.5} />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        value={value}
        aria-label={labels.quantity}
        onChange={(e) => {
          const n = Math.floor(Number(e.target.value));
          if (Number.isFinite(n)) onChange(Math.max(min, n));
        }}
        className={(compact ? "h-11 w-10 sm:h-9 " : "h-11 w-12 ") + "bg-transparent text-center font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"}
      />
      <button type="button" className={btn} onClick={() => onChange(value + 1)} aria-label={labels.increase}>
        <Plus aria-hidden className="size-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}
