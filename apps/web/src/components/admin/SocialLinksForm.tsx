"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ExternalLink } from "lucide-react";
import type { SocialLinksState } from "@/actions/admin/settings";
import { normalizeSocialLink, SOCIAL_PLATFORMS, type SocialKey, type SocialLinks } from "@/lib/social";
import { SocialIcon } from "@/components/layout/SocialLinks";
import { buttonClass, errorProps, inputClass } from "@/components/admin/form";
import { withSavedToast } from "@/lib/toast";

type Values = Record<SocialKey, string>;

const toValues = (links: SocialLinks): Values =>
  Object.fromEntries(SOCIAL_PLATFORMS.map(({ key }) => [key, links[key] ?? ""])) as Values;

/**
 * One field per platform. A field left empty hides that icon on the site.
 * Fields are checked on save (here, then on the server). An error clears as soon as the
 * field is edited, never on blur: a message vanishing on blur moves the Save button
 * out from under the pointer, and the click is lost.
 */
export function SocialLinksForm({
  action,
  current,
}: {
  action: (prev: SocialLinksState, formData: FormData) => Promise<SocialLinksState>;
  current: SocialLinks;
}) {
  const id = useId();
  const [state, dispatch, pending] = useActionState(withSavedToast(action, "Social links saved"), { status: "idle" });
  const [values, setValues] = useState<Values>(() => toValues(current));
  const [errors, setErrors] = useState<Partial<Record<SocialKey, string>>>({});
  const alertRef = useRef<HTMLParagraphElement>(null);

  // After a save, show the links as stored ("@pawan" becomes the full profile link).
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.status === "saved") {
      setValues(toValues(state.links));
      setErrors({});
    }
    if (state.status === "invalid") setErrors({ [state.field]: state.message });
  }
  useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
    if (state.status === "invalid") document.getElementById(`${id}-${state.field}`)?.focus();
  }, [state, id]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = SOCIAL_PLATFORMS.map(({ key }) => [key, normalizeSocialLink(key, values[key])] as const).filter(([, r]) => !r.ok);
    if (found.length > 0) {
      setErrors(Object.fromEntries(found.map(([key, r]) => [key, r.ok ? undefined : r.message])));
      document.getElementById(`${id}-${found[0]![0]}`)?.focus();
      return;
    }
    const formData = new FormData(e.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {state.status === "error" && (
        <p ref={alertRef} tabIndex={-1} role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive outline-none">
          {state.message}
        </p>
      )}

      <ul className="flex flex-col gap-4">
        {SOCIAL_PLATFORMS.map((p) => {
          const fieldId = `${id}-${p.key}`;
          const error = errors[p.key];
          const saved = current[p.key];
          return (
            <li key={p.key} className="flex flex-col gap-1.5">
              <div className="flex min-h-9 items-center justify-between gap-3">
                <label htmlFor={fieldId} className="flex items-center gap-2 text-sm font-medium">
                  <SocialIcon platform={p.key} className="size-4 text-muted-foreground" />
                  {p.name}
                </label>
                {saved && saved === values[p.key] && (
                  <a
                    href={saved}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    Open <ExternalLink aria-hidden className="size-3.5" />
                    <span className="sr-only"> {p.name} page in a new tab</span>
                  </a>
                )}
              </div>
              <input
                id={fieldId}
                name={p.key}
                type="text"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={values[p.key]}
                onChange={(e) => {
                  setValues((v) => ({ ...v, [p.key]: e.target.value }));
                  if (error) setErrors((errs) => ({ ...errs, [p.key]: undefined }));
                }}
                placeholder={`${p.hosts[0]}/yourpage or @username`}
                className={inputClass}
                {...errorProps(fieldId, error)}
              />
              {error && (
                <p id={`${fieldId}-error`} className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "Saving…" : "Save links"}
        </button>
        <p className="text-sm text-muted-foreground">
          {state.status === "saved" && !pending && "Saved. The icons update on the site now."}
        </p>
      </div>
    </form>
  );
}
