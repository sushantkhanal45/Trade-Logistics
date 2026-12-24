"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ShoppingCart } from "lucide-react";
import { cartCount, useCart } from "@/store/cart";

const subscribe = () => () => {};

/**
 * The link's accessible name comes from its own text ("Cart 2 items"), so it always contains
 * the words and number on screen: phones see the icon and count, desktops the word too.
 * The space between the word and the count is a real one: browsers don't reliably add one.
 */
export function CartButton({
  href,
  label,
  itemLabels,
}: {
  href: string;
  label: string;
  /** Spoken after the count: "item" / "items". */
  itemLabels: { one: string; many: string };
}) {
  const items = useCart((s) => s.items);
  // Cart lives in localStorage: render 0 on the server, real count after hydration.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const count = hydrated ? cartCount(items) : 0;

  return (
    <Link
      href={href}
      className="relative flex h-11 items-center gap-2 rounded-full px-3 text-foreground transition-colors duration-200 hover:bg-muted lg:bg-primary lg:px-4 lg:text-on-primary lg:hover:bg-primary-hover"
    >
      <ShoppingCart aria-hidden className="size-5" strokeWidth={1.75} />
      <span className="sr-only lg:not-sr-only lg:text-sm lg:font-semibold">{label}</span>{" "}
      {count > 0 && (
        <span className="absolute top-1 right-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-xs leading-5 font-semibold text-on-accent lg:static lg:bg-card lg:text-primary">
          {count}
          <span className="sr-only"> {count === 1 ? itemLabels.one : itemLabels.many}</span>
        </span>
      )}
    </Link>
  );
}
