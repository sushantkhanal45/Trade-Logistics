import Image from "next/image";
import { cn } from "@/lib/utils";

/** Path of the firm's round badge logo (transparent PNG, 256 px). Original: docs/design-system/brand/. */
export const LOGO_SRC = "/brand/logo.png";

/**
 * The firm's badge + name, used in the header and footer.
 * The name wraps onto two balanced lines so the long firm name fits beside the navigation.
 */
export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 sm:gap-2.5", className)}>
      <Image src={LOGO_SRC} alt="" width={256} height={256} preload className="size-10 shrink-0 sm:size-12" />
      <span className="max-w-[8rem] text-balance text-[13px] sm:max-w-[11.5rem] sm:text-[15px] font-semibold leading-[1.2] tracking-tight text-foreground">
        {name}
      </span>
    </span>
  );
}
