"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CornerDownRight, ImageOff, Inbox, LayoutGrid, MessagesSquare, Search, ShoppingBag } from "lucide-react";
import type { AdminSearchResults } from "@/lib/admin/search";
import { inputClass } from "@/components/admin/form";
import { SuggestCombobox, type SuggestOption } from "@/components/search/SuggestCombobox";
import { cn } from "@/lib/utils";

/** Inputs the "/" shortcut can focus; the search page's own box wins over the sidebar's. */
const SELECTOR = "input[data-admin-search]";

/**
 * The admin-wide search box, with a few matching records of each kind as you type.
 * A plain GET form to /admin/search underneath, so Enter and no-JavaScript still work.
 */
export function AdminSearchBox({
  q,
  variant,
  autoFocus,
  className,
}: {
  q?: string;
  /** "page" is the box on the search page itself. */
  variant: "sidebar" | "page";
  autoFocus?: boolean;
  className?: string;
}) {
  const id = `admin-search-${variant}`;
  return (
    <form action="/admin/search" role="search" className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        Search the admin
      </label>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <SuggestCombobox<AdminSearchResults>
        id={id}
        defaultValue={q}
        autoFocus={autoFocus}
        enterKeyHint="search"
        data-admin-search={variant}
        placeholder={variant === "page" ? "Product, order number, reference, name or phone" : "Search"}
        className={cn(inputClass, "peer pl-9", variant === "sidebar" && "h-10 pr-9 text-sm")}
        endpoint={(text) => `/admin/search/suggest?q=${encodeURIComponent(text)}`}
        toGroups={suggestionGroups}
        footer={(text) => ({
          key: "all",
          href: `/admin/search?q=${encodeURIComponent(text)}`,
          content: (
            <>
              <ArrowUpRight aria-hidden className="size-4 shrink-0 text-primary" />
              <span className="font-medium text-primary">See all results for “{text}”</span>
            </>
          ),
        })}
        countLabel="{n} suggestions"
        listLabel="Search suggestions"
        // The sidebar is narrow: let the list run wider than the box.
        listClassName={cn(
          "rounded-lg text-sm shadow-[0_16px_40px_-20px_rgb(17_26_20/0.35)]",
          variant === "sidebar" && "right-auto w-[min(28rem,calc(100vw-2rem))]",
        )}
      />
      {variant === "sidebar" && (
        <kbd
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-border px-1.5 font-mono text-xs text-muted-foreground peer-[:not(:placeholder-shown)]:hidden"
        >
          /
        </kbd>
      )}
    </form>
  );
}

/** "/" anywhere in the admin (outside a text field) focuses search, or opens the search page. */
export function AdminSearchShortcut() {
  const router = useRouter();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const visible = [...document.querySelectorAll<HTMLInputElement>(SELECTOR)].filter((el) => el.offsetParent !== null);
      const input = visible.find((el) => el.dataset.adminSearch === "page") ?? visible[0];
      e.preventDefault();
      if (input) {
        input.focus();
        input.select();
      } else {
        router.push("/admin/search");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  return null;
}

const npr = (paisa: number) => `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const icon = "size-4 shrink-0 text-muted-foreground";

function Line({ title, detail, mono }: { title: string; detail?: string | null; mono?: boolean }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate font-medium">{title}</span>
      {detail && <span className={cn("block truncate text-muted-foreground", mono && "font-mono text-xs")}>{detail}</span>}
    </span>
  );
}

function suggestionGroups(r: AdminSearchResults) {
  const lead = (path: string, Icon: typeof Inbox) => (d: AdminSearchResults["quotes"]["rows"][number]): SuggestOption => ({
    key: `${path}:${d.id}`,
    href: `/admin/${path}/${d.id}`,
    content: (
      <>
        <Icon aria-hidden className={icon} strokeWidth={1.5} />
        <Line title={d.name} detail={`${d.refNo} · ${d.mobile}`} mono />
      </>
    ),
  });
  return [
    {
      label: "Pages",
      options: r.pages.map((p) => ({
        key: `page:${p.href}`,
        href: p.href,
        content: (
          <>
            <CornerDownRight aria-hidden className={icon} strokeWidth={1.5} />
            <Line title={p.title} detail={p.description} />
          </>
        ),
      })),
    },
    {
      label: "Orders",
      options: r.orders.rows.map((o) => ({
        key: `order:${o.id}`,
        href: `/admin/orders/${o.id}`,
        content: (
          <>
            <ShoppingBag aria-hidden className={icon} strokeWidth={1.5} />
            <Line title={o.customerName} detail={`${o.orderNo} · ${npr(o.totalPaisa)}`} mono />
          </>
        ),
      })),
    },
    { label: "Quote requests", options: r.quotes.rows.map(lead("quotes", Inbox)) },
    { label: "Enquiries", options: r.enquiries.rows.map(lead("enquiries", MessagesSquare)) },
    {
      label: "Products",
      options: r.products.rows.map((p) => ({
        key: `product:${p.id}`,
        href: `/admin/products/${p.id}`,
        content: (
          <>
            <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted text-muted-foreground">
              {p.imageUrl ? <Image src={p.imageUrl} alt="" fill sizes="32px" className="object-cover" /> : <ImageOff aria-hidden className="size-3.5" />}
            </span>
            <Line title={p.name} detail={`${p.category}${p.status === "DRAFT" ? " · Draft" : ""}`} />
          </>
        ),
      })),
    },
    {
      label: "Categories",
      options: r.categories.map((c) => ({
        key: `category:${c.id}`,
        href: `/admin/categories/${c.id}`,
        content: (
          <>
            <LayoutGrid aria-hidden className={icon} strokeWidth={1.5} />
            <Line title={c.name} detail={c.nameNe} />
          </>
        ),
      })),
    },
  ];
}
