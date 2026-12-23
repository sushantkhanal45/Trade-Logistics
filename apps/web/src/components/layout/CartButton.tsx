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
      className="relative flex h-11 items-center gap-2 rounded-full px-3 text-foreground transition-colors duration-200 hover:bg-muted lg:bg-primary lg:px-4 lg:text-on-primary lg:hover:bg-primary-hover"
    >
      <ShoppingCart aria-hidden className="size-5" strokeWidth={1.75} />
      <span aria-hidden className="hidden text-sm font-semibold lg:inline">
        {label}
      </span>
      {count > 0 && (
        <span className="absolute top-1 right-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-xs leading-5 font-semibold text-on-accent lg:static lg:bg-card lg:text-primary">
          {count}
        </span>
      )}
    </Link>
  );
}
