"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { useCart } from "@/store/cart";
import { QuantityStepper } from "./QuantityStepper";

export function AddToCart({
  productId,
  minQty,
  cartHref,
  labels,
}: {
  productId: string;
  minQty: number;
  cartHref: string;
  labels: {
    add: string;
    added: string;
    viewCart: string;
    decrease: string;
    increase: string;
    quantity: string;
  };
}) {
  const add = useCart((s) => s.add);
  const [qty, setQty] = useState(minQty);
  const [added, setAdded] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={qty} min={minQty} onChange={setQty} labels={labels} />
        <button
          type="button"
          onClick={() => {
            add(productId, qty);
            setAdded(true);
          }}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-accent px-6 font-semibold text-on-accent transition-colors duration-200 hover:bg-accent-hover"
        >
          {added ? (
            <Check aria-hidden className="size-4" strokeWidth={2} />
          ) : (
            <ShoppingCart aria-hidden className="size-4" strokeWidth={2} />
          )}
          {added ? labels.added : labels.add}
        </button>
      </div>
      <p aria-live="polite" className="min-h-6 text-sm">
        {added && (
          <Link href={cartHref} className="font-medium text-primary underline-offset-4 hover:underline">
            {labels.viewCart}
          </Link>
        )}
      </p>
    </div>
  );
}
