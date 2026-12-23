"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SuggestOption = {
  /** Unique within one list. */
  key: string;
  href: string;
  content: ReactNode;
  /** Text to leave in the box when this option is picked (a suggested search). */
  fillText?: string;
};

export type SuggestGroup = { label: string; options: SuggestOption[] };

const DEBOUNCE_MS = 150;

/**
 * A search input that lists suggestions as you type: the WAI-ARIA combobox pattern with a
 * listbox. Arrow keys move, Enter opens, Escape closes; a pointer works the same.
 * Put it in a GET form in place of the plain input: when nothing is picked, or without
 * JavaScript, the form submits as before. The form, or a wrapper, must be `relative`.
 */
export function SuggestCombobox<T>({
  endpoint,
  toGroups,
  footer,
  countLabel,
  listLabel,
  minChars = 2,
  defaultValue = "",
  listClassName,
  ...input
}: Omit<ComponentProps<"input">, "defaultValue" | "value" | "onChange" | "type" | "name"> & {
  /** URL to fetch suggestions for a query from. */
  endpoint: (q: string) => string;
  /** The groups to list for a result; `q` is what was typed. */
  toGroups: (data: T, q: string) => SuggestGroup[];
  /** A last option under the groups, e.g. "See all results". */
  footer?: (q: string) => SuggestOption;
  /** For screen readers; "{n}" becomes the number of suggestions. */
  countLabel: string;
  listLabel: string;
  minChars?: number;
  defaultValue?: string;
  listClassName?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(defaultValue);
  const [data, setData] = useState<{ q: string; result: T } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const cache = useRef(new Map<string, T>());
  // The latest endpoint, without re-running the fetch effect when the parent re-renders.
  const endpointRef = useRef(endpoint);
  useEffect(() => {
    endpointRef.current = endpoint;
  });

  const q = value.trim();
  useEffect(() => {
    if (q.length < minChars) return;
    const key = q.toLowerCase();
    const hit = cache.current.get(key);
    if (hit) {
      setData({ q, result: hit });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(endpointRef.current(q), { signal: controller.signal });
        if (!res.ok) return;
        const result = (await res.json()) as T;
        cache.current.set(key, result);
        setData({ q, result });
      } catch {
        // Aborted or offline: keep the last suggestions; the form still works.
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, minChars]);

  // Only ever show suggestions for what is in the box now, never a stale query's.
  const fresh = q.length >= minChars && data && data.q.toLowerCase() === q.toLowerCase();
  const groups = fresh ? toGroups(data.result, q).filter((g) => g.options.length > 0) : [];
  const found = groups.reduce((n, g) => n + g.options.length, 0);
  const options = groups.flatMap((g) => g.options);
  const last = found > 0 && footer ? footer(q) : null;
  if (last) options.push(last);
  const expanded = open && options.length > 0;
  const optionId = (i: number) => `${listId}-${i}`;

  function pick(option: SuggestOption) {
    setOpen(false);
    setActive(-1);
    if (option.fillText !== undefined) setValue(option.fillText);
    router.push(option.href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (options.length === 0) return;
      e.preventDefault();
      setOpen(true);
      // Positions cycle through the options and back to the input itself (-1).
      const total = options.length + 1;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => ((i + 1 + step + total) % total) - 1);
    } else if (e.key === "Enter" && expanded && active >= 0 && active < options.length) {
      e.preventDefault();
      pick(options[active]);
    } else if (e.key === "Escape" && expanded) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  let index = 0;
  const renderOption = (o: SuggestOption) => {
    const i = index++;
    return (
      <li key={o.key} id={optionId(i)} role="option" aria-selected={i === active}>
        <Link
          href={o.href}
          tabIndex={-1}
          onClick={(e) => {
            e.preventDefault();
            pick(o);
          }}
          onMouseEnter={() => setActive(i)}
          className={cn("flex min-h-11 items-center gap-3 px-4 py-2 transition-colors", i === active && "bg-muted")}
        >
          {o.content}
        </Link>
      </li>
    );
  };

  return (
    <>
      <input
        {...input}
        name="q"
        type="search"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <p className="sr-only" aria-live="polite">
        {expanded ? countLabel.replace("{n}", String(found)) : ""}
      </p>
      <ul
        id={listId}
        role="listbox"
        aria-label={listLabel}
        hidden={!expanded}
        // Keep focus in the input while a pointer picks an option.
        onMouseDown={(e) => e.preventDefault()}
        className={cn(
          "absolute top-full right-0 left-0 z-50 mt-2 max-h-[min(70vh,32rem)] overflow-y-auto border border-border bg-card py-2 text-left",
          listClassName,
        )}
      >
        {groups.map((g) => (
          <li key={g.label} role="presentation">
            <p aria-hidden className="px-4 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {g.label}
            </p>
            <ul role="presentation">{g.options.map(renderOption)}</ul>
          </li>
        ))}
        {last && (
          <li role="presentation" className="mt-1 border-t border-border pt-1">
            <ul role="presentation">{renderOption(last)}</ul>
          </li>
        )}
      </ul>
    </>
  );
}
