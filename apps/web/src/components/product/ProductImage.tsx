import Image from "next/image";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./CategoryIcon";

/**
 * Product photo in a fixed square (no layout shift), or the category's icon as a calm
 * placeholder until photos are supplied. Inside a `group` link the photo zooms slightly on hover.
 */
export function ProductImage({
  src,
  alt,
  categoryIcon,
  className,
  sizes = "(min-width: 1024px) 25vw, 50vw",
  priority = false,
}: {
  src: string | null;
  alt: string;
  categoryIcon: string | null | undefined;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    <div className={cn("relative aspect-square overflow-hidden bg-muted", className)}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          preload={priority}
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div className="grid size-full place-items-center">
          <span className="grid size-[42%] max-h-28 max-w-28 min-h-10 min-w-10 place-items-center rounded-full bg-card text-primary/75 shadow-[0_10px_24px_-12px_rgb(17_26_20/0.25)]">
            <CategoryIcon name={categoryIcon} className="size-1/2" />
          </span>
        </div>
      )}
    </div>
  );
}
