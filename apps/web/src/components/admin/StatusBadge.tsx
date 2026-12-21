/** Published vs draft, shown with text plus a dot so colour is never the only signal. */
export function StatusBadge({ status }: { status: "DRAFT" | "PUBLISHED" }) {
  return status === "PUBLISHED" ? (
    <span className="inline-flex items-center gap-1.5 font-medium text-primary">
      <span aria-hidden className="size-2 rounded-full bg-primary" />
      Published
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <span aria-hidden className="size-2 rounded-full border border-muted-foreground" />
      Draft
    </span>
  );
}
