/** Title and lead paragraph at the top of a content page. */
export function PageIntro({ title, intro }: { title: string; intro: string }) {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{intro}</p>
    </>
  );
}

/** Numbered steps, e.g. how an inquiry is handled. */
export function Steps({ steps }: { steps: readonly { title: string; text: string }[] }) {
  return (
    <ol className="space-y-5">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-4">
          <span
            aria-hidden
            className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold text-primary"
          >
            {i + 1}
          </span>
          <div>
            <p className="font-medium">{step.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{step.text}</p>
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
