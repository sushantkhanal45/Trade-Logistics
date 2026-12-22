"use client";

import { Search } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * The hero's product search. The placeholder types out real product names one after
 * another as a hint; it stays on the plain placeholder when reduced motion is preferred.
 */
export function HeroSearch({
  action,
  label,
  button,
  placeholder,
  examples,
}: {
  action: string;
  label: string;
  button: string;
  placeholder: string;
  examples: string[];
}) {
  const [hint, setHint] = useState(placeholder);

  useEffect(() => {
    if (examples.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    let word = 0;
    let chars = 0;
    let deleting = false;
    const tick = () => {
      const text = examples[word % examples.length];
      if (!deleting) {
        chars++;
        setHint(`${text.slice(0, chars)}`);
        if (chars === text.length) {
          deleting = true;
          timer = window.setTimeout(tick, 1800);
          return;
        }
        timer = window.setTimeout(tick, 70);
      } else {
        chars--;
        setHint(text.slice(0, chars));
        if (chars === 0) {
          deleting = false;
          word++;
          timer = window.setTimeout(tick, 180);
          return;
        }
        timer = window.setTimeout(tick, 35);
      }
    };
    timer = window.setTimeout(tick, 1200);
    return () => window.clearTimeout(timer);
  }, [examples]);

  return (
    <form
      role="search"
      action={action}
      className="flex items-center gap-2 rounded-lg border border-border bg-card p-1.5 transition-shadow duration-200 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15"
    >
      <label htmlFor="hero-search" className="sr-only">
        {label}
      </label>
      <Search aria-hidden className="ml-3 size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      <input
        id="hero-search"
        type="search"
        name="q"
        placeholder={hint}
        autoComplete="off"
        className="h-11 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
      />
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-primary px-5 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover"
      >
        {button}
      </button>
    </form>
  );
}
