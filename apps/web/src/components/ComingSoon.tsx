import { Construction } from "lucide-react";

/** Placeholder for pages that are planned but not built yet. */
export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <section className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
      <Construction aria-hidden className="size-8 text-primary" strokeWidth={1.5} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted-foreground">{text}</p>
    </section>
  );
}
