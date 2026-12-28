"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { CargoCrane, CargoPlane, CargoShip } from "./CargoArt";

/**
 * Home page's cargo section, drawn as one scene: a golden-hour sky holding the text (`sky`),
 * and the sea below holding the transport cards (`sea`). A container ship sails along the
 * horizon past a quayside crane, and a cargo plane crosses the sky now and then.
 *
 * - Only whole elements are moved (globals.css: .cargo-*), like the cover's truck.
 * - Pause stops it, and it also stops while it is off screen.
 * - With reduced motion the ship and plane stand still in view.
 */
export function CargoScene({ labels, sky, sea }: { labels: { pause: string; play: string }; sky: ReactNode; sea: ReactNode }) {
  const [paused, setPaused] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setOffscreen(!entry.isIntersecting));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} data-still={paused || offscreen || undefined} className="cargo-scene relative isolate overflow-hidden rounded-3xl text-white">
      {/* ── Sky, with the text ── */}
      <div className="cargo-sky relative px-5 pt-8 pb-40 sm:px-10 sm:pt-12 lg:px-14 lg:pt-14 lg:pb-40">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <span className="cargo-sun" />
          <span className="cargo-cloud top-[18%] right-[30%] max-lg:hidden" />
          <span className="cargo-cloud top-[34%] right-[8%] scale-75 max-lg:hidden" />
          <div className="cargo-crane">
            <CargoCrane />
          </div>
          <div className="hero-loop cargo-plane-track">
            <div className="cargo-plane">
              <CargoPlane />
            </div>
          </div>
        </div>
        <div className="relative z-10 max-w-xl">{sky}</div>
      </div>

      {/* ── Sea, with the cards ── */}
      <div className="cargo-sea relative px-5 pt-10 pb-6 sm:px-10 sm:pb-10 lg:px-14 lg:pt-12 lg:pb-14">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <span className="cargo-glint" />
          <span className="cargo-wave top-0 bg-white/45" />
          <span className="cargo-wave cargo-wave-dash top-5 lg:top-6" />
        </div>
        <div aria-hidden className="hero-loop cargo-ship-track pointer-events-none">
          <div className="cargo-ship">
            <div className="hero-loop cargo-bob">
              <CargoShip />
            </div>
          </div>
        </div>
        <div className="relative z-10">{sea}</div>
      </div>

      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? labels.play : labels.pause}
        className="absolute top-3 right-3 z-20 grid size-11 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/30 transition-colors duration-200 ring-inset hover:bg-white/20 motion-reduce:hidden sm:top-4 sm:right-4"
      >
        {paused ? <Play aria-hidden className="size-5" strokeWidth={2} /> : <Pause aria-hidden className="size-5" strokeWidth={2} />}
      </button>
    </div>
  );
}
