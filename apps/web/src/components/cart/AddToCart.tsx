"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/store/cart";
import { QuantityStepper } from "./QuantityStepper";

export function AddToCart({
  productId,
  name,
  minQty,
  cartHref,
  labels,
}: {
  productId: string;
  name: string;
  minQty: number;
  cartHref: string;
  labels: {
    add: string;
    added: string;
    addedToast: string;
    viewCart: string;
    decrease: string;
    increase: string;
    quantity: string;
  };
}) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  const [qty, setQty] = useState(minQty);
  const [added, setAdded] = useState(false);

  return (
    <div className="space-y-3">
      <div data-fab-avoid className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={qty} min={minQty} onChange={setQty} labels={labels} />
        <button
          type="button"
          onClick={() => {
            add(productId, qty);
            setAdded(true);
            toast.success(labels.addedToast.replace("{name}", () => name), {
              action: { label: labels.viewCart, onClick: () => router.push(cartHref) },
            });
          }}
          className="btn btn-accent flex-1"
        >
          {added ? (
            <Check aria-hidden className="size-4" strokeWidth={2} />
          ) : (
            <ShoppingCart aria-hidden className="size-4" strokeWidth={2} />
          )}
          {added ? labels.added : labels.add}
        </button>
      </div>
      <p className="min-h-6 text-sm">
        {added && (
          <Link href={cartHref} className="font-medium text-primary underline-offset-4 hover:underline">
            {labels.viewCart}
          </Link>
        )}
      </p>
    </div>
  );
}
