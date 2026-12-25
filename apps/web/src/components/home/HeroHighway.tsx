"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { HeroTruck } from "./HeroTruck";

export type HeroLoad = { href: string; name: string; icon: string | null | undefined };
export type HeroLabels = { onTruck: string; pick: string; pause: string; play: string };

/**
 * Home cover: the firm's truck on the open road, carrying one product category at a time. The text (children) is rendered on the server.
 *
 * - The bar under the chosen category's icon is the clock: when its animation ends, the next
 *   category shows on the truck. Picking a category loads it straight away.
 * - Pause stops everything that moves on its own. The scene also stops while it is off screen.
 * - With reduced motion the truck stands still, fully loaded, and the icons still change the load.
 * - Scrolling down drives the truck off to the right, where the browser supports it (globals.css).
 */
export function HeroHighway({ loads, labels, footer, children }: { loads: HeroLoad[]; labels: HeroLabels; footer: ReactNode; children: ReactNode }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setOffscreen(!entry.isIntersecting));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const show = (i: number) => setActive(i % loads.length);
  const load = loads[active];

  return (
    <div
      ref={ref}
      data-still={paused || offscreen || undefined}
      className="hero-highway relative isolate flex flex-col overflow-hidden text-primary-hover lg:min-h-[clamp(41rem,calc(100svh-10.5rem),56rem)]"
    >
      <div className="relative z-10 lg:flex lg:flex-1 lg:items-center lg:pb-[15.25rem]">{children}</div>

      {/* ── The road ── */}
      <div aria-hidden className="hero-scene pointer-events-none relative h-[17.5rem] sm:h-[24rem] lg:absolute lg:inset-x-0 lg:bottom-14 lg:-z-10 lg:h-[21rem]">
        <span className="hero-loop hero-strip hero-grass" />
        <span className="hero-road">
          <span className="hero-loop hero-strip hero-dashes" />
        </span>
        <div className="hero-truck">
          <div className="hero-enter">
            <HeroTruck load={load} loadKey={active} />
          </div>
        </div>
      </div>

      {/* ── Card: what is on the truck, and the choice of loads ── */}
      {load && (
        <div className="relative z-10 bg-primary-hover px-4 pt-4 sm:px-6 lg:absolute lg:bottom-24 lg:left-[max(2rem,calc((100vw-90rem)/2+2rem))] lg:bg-transparent lg:p-0">
          <div className="hero-sign mx-auto w-full max-w-md rounded-2xl bg-card px-3 pt-2.5 pb-1.5 text-foreground lg:w-[23.5rem]">
            <div>
              <div className="flex items-center gap-2 pl-1">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-tight text-muted-foreground">{labels.onTruck}</p>
                  <Link href={load.href} className="group/load flex min-h-8 items-center gap-1.5 text-lg leading-tight font-bold hover:underline">
                    <span className="truncate">{load.name}</span>
                    <ArrowRight aria-hidden className="size-5 shrink-0 text-primary transition-transform duration-200 group-hover/load:translate-x-1" strokeWidth={2.5} />
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? labels.play : labels.pause}
                  className="grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-200 hover:bg-muted motion-reduce:hidden max-sm:order-first max-sm:-ml-1"
                >
                  {paused ? <Play aria-hidden className="size-5" strokeWidth={2} /> : <Pause aria-hidden className="size-5" strokeWidth={2} />}
                </button>
              </div>
              {loads.length > 1 && (
                <div role="group" aria-label={labels.pick} className="flex">
                  {loads.map((l, i) => (
                    <button
                      key={l.href}
                      type="button"
                      aria-label={l.name}
                      title={l.name}
                      aria-pressed={i === active}
                      onClick={() => show(i)}
                      className="group/pick grid h-11 min-w-0 flex-1 place-items-center"
                    >
                      <span className="relative grid h-9 w-full max-w-10 place-items-center overflow-hidden rounded-md text-muted-foreground transition-colors duration-200 group-hover/pick:bg-muted group-aria-pressed/pick:bg-gold group-aria-pressed/pick:text-primary-hover">
                        <CategoryIcon name={l.icon} className="size-5" strokeWidth={2} />
                        {i === active && <span onAnimationEnd={() => show(active + 1)} className="hero-loop hero-clock" />}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="relative z-10 bg-primary-hover text-white">{footer}</div>
    </div>
  );
}
