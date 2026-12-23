/** Title and lead paragraph at the top of a content page. */
export function PageIntro({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-6 py-8 md:px-10 md:py-12">
      <h1 className="text-3xl leading-tight text-balance md:text-[2.75rem]">{title}</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{intro}</p>
    </div>
  );
}

/** Numbered steps, e.g. how an inquiry is handled. `dark` is for evergreen panels. */
export function Steps({
  steps,
  tone = "light",
}: {
  steps: readonly { title: string; text: string }[];
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <ol className="relative space-y-6">
      {steps.map((step, i) => (
        <li key={step.title} className="relative flex gap-4">
          {i < steps.length - 1 && (
            <span
              aria-hidden
              className={`absolute top-9 bottom-[-1.25rem] left-[0.9375rem] w-px ${dark ? "bg-white/20" : "bg-border"}`}
            />
          )}
          <span
            aria-hidden
            className={`relative grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${
              dark ? "bg-olive-light text-primary-hover" : "bg-primary text-on-primary"
            }`}
          >
            {i + 1}
          </span>
          <div className="pt-1">
            <p className="font-semibold">{step.title}</p>
            <p className={`mt-1 text-sm ${dark ? "text-white/80" : "text-muted-foreground"}`}>{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Heading plus text blocks, used by the delivery and privacy pages. */
export function TextSections({ sections }: { sections: readonly { title: string; text: string }[] }) {
  return (
    <div className="space-y-8">
      {sections.map((s) => (
        <section key={s.title}>
          <h2 className="text-lg font-semibold">{s.title}</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">{s.text}</p>
        </section>
      ))}
    </div>
  );
}
