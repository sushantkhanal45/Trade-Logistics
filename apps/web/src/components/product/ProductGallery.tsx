"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProductImage } from "./ProductImage";

type Photo = { url: string; width: number; height: number };

/**
 * The product page's photos: a large one and, when there are several, previous/next
 * buttons and a row of thumbnails. With none, the category placeholder.
 * Labels are "Name 2/3", which reads the same in English and Nepali.
 */
export function ProductGallery({
  photos,
  name,
  categoryIcon,
  labels,
}: {
  photos: Photo[];
  name: string;
  categoryIcon: string;
  labels: { previous: string; next: string };
}) {
  const [current, setCurrent] = useState(0);
  const shown = photos[current] ?? photos[0];
  const many = photos.length > 1;
  const go = (step: number) => setCurrent((i) => (i + step + photos.length) % photos.length);

  const arrow =
    "absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-card/95 text-foreground shadow-md transition-colors duration-200 hover:bg-card hover:text-primary";

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <ProductImage
          src={shown?.url ?? null}
          alt={many ? `${name} (${current + 1}/${photos.length})` : name}
          categoryIcon={categoryIcon}
          className="rounded-2xl border border-border"
          sizes="(min-width: 1024px) 58vw, 100vw"
          priority
        />
        {many && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label={labels.previous} className={cn(arrow, "left-3")}>
              <ChevronLeft aria-hidden className="size-5" strokeWidth={1.75} />
            </button>
            <button type="button" onClick={() => go(1)} aria-label={labels.next} className={cn(arrow, "right-3")}>
              <ChevronRight aria-hidden className="size-5" strokeWidth={1.75} />
            </button>
            <p
              aria-hidden
              className="absolute bottom-3 right-3 rounded-full bg-foreground/75 px-2.5 py-0.5 text-xs font-medium tabular-nums text-white"
            >
              {current + 1} / {photos.length}
            </p>
          </>
        )}
      </div>
      {many && (
        <ul className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {photos.map((photo, i) => (
            <li key={photo.url}>
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`${name} ${i + 1}/${photos.length}`}
                aria-pressed={i === current}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-xl border-2 transition-colors",
                  i === current ? "border-primary" : "border-transparent opacity-75 hover:opacity-100",
                )}
              >
                <Image src={photo.url} alt="" fill sizes="(min-width: 1024px) 8vw, 20vw" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
