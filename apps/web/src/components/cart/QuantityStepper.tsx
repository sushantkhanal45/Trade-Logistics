"use client";

import { Minus, Plus } from "lucide-react";

export function QuantityStepper({
  value,
  min,
  onChange,
  labels,
}: {
  value: number;
  min: number;
  onChange: (value: number) => void;
  labels: { decrease: string; increase: string; quantity: string };
}) {
  const btn =
    "grid size-11 place-items-center rounded-full text-foreground transition-colors duration-200 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="inline-flex items-center rounded-full border border-border bg-card">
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
        className="h-11 w-12 bg-transparent text-center font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" className={btn} onClick={() => onChange(value + 1)} aria-label={labels.increase}>
        <Plus aria-hidden className="size-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}
