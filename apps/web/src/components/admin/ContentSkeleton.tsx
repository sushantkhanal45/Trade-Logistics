/**
 * Placeholder for the part of an admin page that waits on the session and the database.
 *
 * Every admin page puts its data behind its own <Suspense> with this fallback, below a
 * static header. The boundary has to live in the page: on a navigation between admin
 * pages the panel layout stays mounted, so a boundary there (or a panel-wide loading.tsx)
 * would not cover the new page.
 */
export function ContentSkeleton({ className }: { className?: string }) {
  return (
    <div aria-busy="true" aria-label="Loading" className={className ?? "mt-8"}>
      <div className="h-5 w-64 max-w-full rounded bg-border/60" />
      <div className="mt-6 h-64 rounded-lg border border-border bg-card" />
    </div>
  );
}
