"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { ProductImage } from "./ProductImage";

type Photo = { url: string; width: number; height: number };

/**
 * The product page's photos: a large one and, when there are several, a row of
 * thumbnails to switch between them. With none, the category placeholder.
 * Labels are "Name 2/3", which reads the same in English and Nepali.
 */
export function ProductGallery({
  photos,
  name,
  categorySlug,
}: {
  photos: Photo[];
  name: string;
  categorySlug: string;
}) {
  const [current, setCurrent] = useState(0);
  const shown = photos[current] ?? photos[0];

  return (
    <div className="flex flex-col gap-3">
      <ProductImage
        src={shown?.url ?? null}
        alt={photos.length > 1 ? `${name} (${current + 1}/${photos.length})` : name}
        categorySlug={categorySlug}
        className="rounded-lg border border-border"
        sizes="(min-width: 768px) 50vw, 100vw"
        priority
      />
      {photos.length > 1 && (
        <ul className="grid grid-cols-5 gap-2">
          {photos.map((photo, i) => (
            <li key={photo.url}>
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`${name} ${i + 1}/${photos.length}`}
                aria-pressed={i === current}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  i === current ? "border-primary ring-1 ring-primary" : "border-border hover:border-foreground/40",
                )}
              >
                <Image src={photo.url} alt="" fill sizes="(min-width: 768px) 10vw, 20vw" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
