"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ShoppingCart } from "lucide-react";
import { cartCount, useCart } from "@/store/cart";

const subscribe = () => () => {};

export function CartButton({ href, label }: { href: string; label: string }) {
  const items = useCart((s) => s.items);
  // Cart lives in localStorage: render 0 on the server, real count after hydration.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const count = hydrated ? cartCount(items) : 0;

  return (
    <Link
      href={href}
      aria-label={count ? `${label} (${count})` : label}
      className="relative grid size-11 place-items-center rounded-md text-foreground transition-colors duration-200 hover:bg-muted"
    >
      <ShoppingCart aria-hidden className="size-5" strokeWidth={1.5} />
      {count > 0 && (
        <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold leading-5 text-on-accent">
          {count}
        </span>
      )}
    </Link>
  );
}
