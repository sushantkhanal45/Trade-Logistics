/** Shown while an admin page loads its data (every admin page reads the session). */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="max-w-[1100px]">
      <div className="h-8 w-48 rounded bg-border/60" />
      <div className="mt-8 h-64 rounded-lg border border-border bg-card" />
    </div>
  );
}
