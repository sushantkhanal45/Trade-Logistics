"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/store/cart";
import { cn } from "@/lib/utils";

/**
 * "Add to cart" on a product card, so buyers can fill the cart from a list without
 * opening each product. Adds the minimum order (or 1); the quantity can be changed in the cart.
 */
export function CardAddToCart({
  productId,
  name,
  quantity,
  cartHref,
  labels,
}: {
  productId: string;
  name: string;
  quantity: number;
  cartHref: string;
  labels: { add: string; added: string; addedToast: string; viewCart: string };
}) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      data-fab-avoid
      onClick={() => {
        add(productId, quantity);
        setAdded(true);
        toast.success(labels.addedToast.replace("{name}", () => name), {
          action: { label: labels.viewCart, onClick: () => router.push(cartHref) },
        });
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setAdded(false), 2000);
      }}
      className={cn(
        "btn btn-sm h-auto min-h-11 w-full gap-1.5 px-2 text-center text-[13px] leading-tight whitespace-normal sm:gap-2 sm:px-3 sm:text-[15px]",
        added ? "btn-primary" : "btn-accent",
      )}
    >
      {added ? (
        <Check aria-hidden className="size-4 shrink-0" strokeWidth={2.25} />
      ) : (
        <ShoppingCart aria-hidden className="size-4 shrink-0" strokeWidth={2} />
      )}
      <span>{added ? labels.added : labels.add}</span>
    </button>
  );
}
