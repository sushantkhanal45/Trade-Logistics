"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import type { CategoryFormState, DeleteCategoryState } from "@/actions/admin/categories";
import type { CategoryEditData } from "@/lib/admin/categories";
import { slugify } from "@/lib/validation/product";
import type { CategoryField } from "@/lib/validation/category";
import { CATEGORY_ICONS } from "@/models/enums";
import { CATEGORY_ICON_SET } from "@/components/product/CategoryIcon";
import { buttonClass, Checkbox, errorProps, Field, inputClass, Section } from "./form";
import { cn } from "@/lib/utils";

const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Form order, so focus goes to the first field with a problem. */
const FIELDS: CategoryField[] = ["nameEn", "nameNe", "slug", "icon", "isPublished", "cartBlocked", "sortOrder"];

export function CategoryForm({
  action,
  category,
}: {
  action: (state: CategoryFormState, formData: FormData) => Promise<CategoryFormState>;
  category: CategoryEditData | null;
}) {
  const [state, dispatch, pending] = useActionState(action, { status: "idle" });
  const errors: Partial<Record<CategoryField, string>> = state.status === "invalid" ? state.errors : {};
  const uid = useId();
  const fid = (name: CategoryField) => `${uid}-${name}`;
  const err = (name: CategoryField) => ({ error: errors[name], props: errorProps(fid(name), errors[name]) });

  // New categories: the URL name follows the English name until edited by hand.
  const [nameEn, setNameEn] = useState(category?.nameEn ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [icon, setIcon] = useState<string>(category?.icon ?? "package");
  const slugChanged = category !== null && slug !== category.slug;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => dispatch(formData));
  }

  const formRef = useRef<HTMLFormElement>(null);
  const bannerRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.status === "error") bannerRef.current?.focus();
    if (state.status === "invalid") {
      const first = FIELDS.find((f) => state.errors[f]);
      if (first) formRef.current?.querySelector<HTMLElement>(`#${CSS.escape(fid(first))}`)?.focus();
    }
    // fid only depends on uid, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {state.status === "error" && (
        <p
          ref={bannerRef}
          role="alert"
          tabIndex={-1}
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm font-medium text-destructive outline-none"
        >
          {state.message}
        </p>
      )}

      <Section title="Name and address">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name (English)" htmlFor={fid("nameEn")} error={err("nameEn").error}>
            <input
              id={fid("nameEn")}
              name="nameEn"
              value={nameEn}
              onChange={(e) => {
                setNameEn(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value).slice(0, 60).replace(/-+$/, ""));
              }}
              className={inputClass}
              {...err("nameEn").props}
            />
          </Field>
          <Field label="Name (Nepali)" htmlFor={fid("nameNe")} optional error={err("nameNe").error} hint="Shown on the Nepali site. Falls back to English.">
            <input id={fid("nameNe")} name="nameNe" lang="ne" defaultValue={category?.nameNe ?? ""} className={inputClass} {...err("nameNe").props} />
          </Field>
          <Field
            className="sm:col-span-2"
            label="URL name"
            htmlFor={fid("slug")}
            error={err("slug").error}
            hint={
              slugChanged ? (
                <span className="flex items-start gap-2 text-accent-hover">
                  <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  This changes the web address of the category and all its products. Links already shared, and search
                  results, will stop working.
                </span>
              ) : (
                `Used in the web address: /products/${slug || "grocery"}`
              )
            }
          >
            <input
              id={fid("slug")}
              name="slug"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value.toLowerCase());
                setSlugTouched(true);
              }}
              spellCheck={false}
              className={inputClass}
              {...err("slug").props}
            />
          </Field>
        </div>
      </Section>

      <Section title="Icon" description="Shown on the category list, and on products that don't have a photo yet.">
        <fieldset aria-describedby={errors.icon ? `${fid("icon")}-error` : undefined}>
          <legend className="sr-only">Icon</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORY_ICONS.map((name, i) => {
              const { icon: Icon, label } = CATEGORY_ICON_SET[name];
              return (
                <label
                  key={name}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                    icon === name ? "border-primary bg-primary/5 text-primary" : "border-border hover:bg-muted",
                  )}
                >
                  <input
                    type="radio"
                    name="icon"
                    value={name}
                    checked={icon === name}
                    onChange={() => setIcon(name)}
                    id={i === 0 ? fid("icon") : undefined}
                    className="sr-only"
                  />
                  <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.5} />
                  {label}
                </label>
              );
            })}
          </div>
          {errors.icon && (
            <p id={`${fid("icon")}-error`} className="mt-2 text-sm text-destructive">
              {errors.icon}
            </p>
          )}
        </fieldset>
      </Section>

      <Section title="Visibility and ordering">
        <div className="flex flex-col gap-3">
          <Checkbox
            name="isPublished"
            defaultChecked={category?.isPublished ?? true}
            label="Show on the website"
            hint="When off, the category and all its products are hidden from the website. Nothing is deleted."
          />
          <Checkbox
            name="cartBlocked"
            defaultChecked={category?.cartBlocked ?? false}
            label="Quote only"
            hint="Hide “Add to cart” for every product in this category (e.g. fuel, until online sale is confirmed). Buyers can still ask for a quote."
          />
        </div>
        <Field className="mt-5 max-w-xs" label="Sort order" htmlFor={fid("sortOrder")} error={err("sortOrder").error} hint="Lower numbers appear first.">
          <input
            id={fid("sortOrder")}
            name="sortOrder"
            type="number"
            min={0}
            step={1}
            defaultValue={category?.sortOrder ?? 0}
            className={`${inputClass} tabular-nums`}
            {...err("sortOrder").props}
          />
        </Field>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 px-4 py-4 backdrop-blur md:-mx-10 md:px-10">
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "Saving…" : category ? "Save changes" : "Create category"}
        </button>
        <Link href="/admin/categories" className={buttonClass.outline}>
          {category ? "Back to categories" : "Cancel"}
        </Link>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {state.status === "saved" && `Saved at ${timeFormat.format(state.at)}.`}
        </p>
      </div>
    </form>
  );
}

/**
 * Delete, for an empty category only. Two steps, so a stray tap can't remove it.
 * A category with products explains what to do instead.
 */
export function DeleteCategory({
  action,
  productCount,
}: {
  action: (state: DeleteCategoryState) => Promise<DeleteCategoryState>;
  productCount: number;
}) {
  const [state, dispatch, pending] = useActionState(action, { status: "idle" });
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <h2 className="font-semibold">Delete category</h2>
      {productCount > 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          It has {productCount === 1 ? "1 product" : `${productCount} products`}, so it can&apos;t be deleted. Move them to
          another category first, or untick “Show on the website” to hide it.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted-foreground">It has no products. Deleting it can&apos;t be undone.</p>
          {state.status === "error" && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {state.message}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            {confirming ? (
              <>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => startTransition(() => dispatch())}
                  className={cn(buttonClass.primary, "bg-destructive hover:bg-destructive/90")}
                >
                  {pending ? "Deleting…" : "Yes, delete it"}
                </button>
                <button type="button" onClick={() => setConfirming(false)} className={buttonClass.outline}>
                  Keep it
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className={cn(buttonClass.outline, "text-destructive")}>
                Delete category
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
