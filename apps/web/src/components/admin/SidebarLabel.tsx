import { cn } from "@/lib/utils";

/**
 * Classes for an item in the admin sidebar: when the sidebar is shrunk to icons, the icon is
 * centred and the item becomes the anchor for its SidebarLabel tooltip.
 */
export const railItem = "group/rail relative sidebar-collapsed:justify-center sidebar-collapsed:gap-0 sidebar-collapsed:px-0";

/**
 * A sidebar item's text. Shown as usual; with the sidebar shrunk to icons it is kept for
 * screen readers only, and shown as a tooltip beside the icon on hover or keyboard focus.
 * Put it inside an element with `railItem`.
 */
export function SidebarLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <>
      <span className={cn("sidebar-collapsed:sr-only", className)}>{children}</span>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 left-full z-10 ml-3 hidden -translate-y-1/2 rounded-md px-2.5 py-1.5",
          "bg-foreground text-sm font-medium whitespace-nowrap text-card shadow-md",
          "sidebar-collapsed:group-hover/rail:block sidebar-collapsed:group-focus-visible/rail:block",
        )}
      >
        {children}
      </span>
    </>
  );
}
