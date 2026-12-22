import Image from "next/image";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./CategoryIcon";

/** Product photo, or the category's icon as a calm placeholder until photos are supplied. */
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
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div className="grid size-full place-items-center text-primary/60">
          <CategoryIcon name={categoryIcon} className="size-10" />
        </div>
      )}
    </div>
  );
}
