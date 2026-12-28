"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { ProductFormState } from "@/actions/admin/products";
import type { CategoryOption, ProductEditData } from "@/lib/admin/products";
import { slugify, type ProductField } from "@/lib/validation/product";
import { ProductPhotos, type ProductPhotosHandle } from "./ProductPhotos";
import { buttonClass, Checkbox, errorProps, Field, inputClass, Section, textareaClass } from "./form";
import { withSavedToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Props = {
  action: (state: ProductFormState, formData: FormData) => Promise<ProductFormState>;
  categories: CategoryOption[];
  product: ProductEditData | null;
  /** Public URL of the product, when it is published. */
  publicHref?: string;
};

const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Field names in form order, for the error summary. */
const fieldLabels: Record<ProductField, string> = {
  nameEn: "Name (English)",
  nameNe: "Name (Nepali)",
  categoryId: "Category",
  unit: "Unit",
  unitNe: "Unit (Nepali)",
  slug: "URL name",
  descriptionEn: "Description (English)",
  descriptionNe: "Description (Nepali)",
  photos: "Photos",
  price: "Price",
  realPrice: "Real price",
  minOrderQty: "Minimum order quantity",
  inStock: "In stock",
  cartBlocked: "Quote only",
  availableForExport: "Available for export",
  status: "Status",
  sortOrder: "Sort order",
};

/**
 * Next keeps a page mounted but hidden after you leave it, and shows it again as it was. A product
 * form should open fresh: whatever was typed and then cancelled must not be waiting next time
 * (use "Save as draft" to keep it). So each time the page is hidden, the form starts over.
 */
export function ProductForm(props: Props) {
  const [round, setRound] = useState(0);
  // Effects are cleaned up when Next hides the page: that is the moment to start over.
  useEffect(() => () => setRound((r) => r + 1), []);
  return <ProductFormBody key={round} {...props} />;
}

type Intent = "PUBLISHED" | "DRAFT";

function ProductFormBody({ action, categories, product, publicHref }: Props) {
  const [state, dispatch, pending] = useActionState(withSavedToast(action, "Product saved"), { status: "idle" });
  const errors: Partial<Record<ProductField, string>> = state.status === "invalid" ? state.errors : {};
  // Ids are unique per form instance: Next keeps the previous page mounted (hidden) during
  // navigation, so a fixed id like "price" could make a label point at the hidden copy.
  const uid = useId();
  const fid = (name: ProductField) => `${uid}-${name}`;
  const err = (name: ProductField) => ({ error: errors[name], props: errorProps(fid(name), errors[name]) });

  // For new products the URL name follows the English name until someone edits it by hand.
  const [nameEn, setNameEn] = useState(product?.nameEn ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [photosBusy, setPhotosBusy] = useState(false);
  const [priceType, setPriceType] = useState<"estimate" | "real">(product?.realPrice ? "real" : "estimate");

  const photosRef = useRef<ProductPhotosHandle>(null);
  // Which button was pressed, so only that one says "Saving…".
  const [intent, setIntent] = useState<Intent | null>(null);

  // Dispatching ourselves (instead of <form action>) stops React from resetting the
  // fields after submit, so a validation error never wipes what was typed. Photos chosen
  // since the last save are uploaded first; if one fails, nothing is saved.
  const submitting = useRef(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return; // a second click while photos upload
    submitting.current = true;
    try {
      // The button pressed sets the status: publish, or keep as a draft.
      const submitter = (e.nativeEvent as SubmitEvent).submitter;
      const formData = new FormData(e.currentTarget, submitter);
      if (!formData.get("status")) formData.set("status", product?.status ?? "DRAFT");
      setIntent(formData.get("status") === "DRAFT" ? "DRAFT" : "PUBLISHED");
      const photos = await photosRef.current?.uploadPending();
      if (!photos) return;
      formData.set("photos", JSON.stringify(photos));
      startTransition(() => dispatch(formData));
    } finally {
      submitting.current = false;
    }
  }

  // Saved: the photos uploaded for this save now belong to the product.
  useEffect(() => {
    if (state.status === "saved") photosRef.current?.markSaved();
  }, [state]);

  // After a failed save, move focus to the summary so keyboard and screen-reader users
  // land on the list of problems; each item links to its field.
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);

  const price = product?.pricePaisa != null ? String(product.pricePaisa / 100) : "";

  const busy = pending || photosBusy;
  /** "Saving…" or "Uploading photos…" on the button that was pressed, while it works. */
  const busyLabel = (button: Intent) => (busy && intent === button ? (photosBusy ? "Uploading photos…" : "Saving…") : null);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {(state.status === "error" || state.status === "invalid") && (
        <div
          ref={summaryRef}
          role="alert"
          tabIndex={-1}
          aria-labelledby={`${uid}-problem`}
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-destructive/40"
        >
          <h2 id={`${uid}-problem`} className="font-semibold text-destructive">
            {state.status === "error" ? state.message : "Please fix the following before saving"}
          </h2>
          {state.status === "invalid" && (
            <ul className="mt-2 flex flex-col gap-1">
              {(Object.keys(fieldLabels) as ProductField[])
                .filter((f) => errors[f])
                .map((f) => (
                  <li key={f}>
                    <a href={`#${fid(f)}`} className="text-destructive underline underline-offset-2">
                      {fieldLabels[f]}: {errors[f]}
                    </a>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      <Section title="Basics">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name (English)" htmlFor={fid("nameEn")} error={err("nameEn").error}>
            <input
              id={fid("nameEn")}
              name="nameEn"
              value={nameEn}
              onChange={(e) => {
                setNameEn(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              className={inputClass}
              {...err("nameEn").props}
            />
          </Field>
          <Field label="Name (Nepali)" htmlFor={fid("nameNe")} optional error={err("nameNe").error} hint="Shown on the Nepali site. Falls back to English.">
            <input id={fid("nameNe")} name="nameNe" lang="ne" defaultValue={product?.nameNe} className={inputClass} {...err("nameNe").props} />
          </Field>
          <Field label="Category" htmlFor={fid("categoryId")} error={err("categoryId").error}>
            <select id={fid("categoryId")} name="categoryId" defaultValue={product?.categoryId ?? ""} className={inputClass} {...err("categoryId").props}>
              <option value="" disabled>
                Choose a category
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.isPublished ? "" : " (hidden)"}
                  {c.cartBlocked ? " (not sold online)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Unit" htmlFor={fid("unit")} error={err("unit").error} hint="What one quantity means: kg, 25 kg bag, piece, box, metre…">
            <input id={fid("unit")} name="unit" defaultValue={product?.unit} className={inputClass} {...err("unit").props} />
          </Field>
          <Field label="Unit (Nepali)" htmlFor={fid("unitNe")} optional error={err("unitNe").error} hint="Shown on the Nepali site, e.g. केजी, २५ केजी बोरा, थान. Falls back to English.">
            <input id={fid("unitNe")} name="unitNe" lang="ne" defaultValue={product?.unitNe} className={inputClass} {...err("unitNe").props} />
          </Field>
          <Field
            className="sm:col-span-2"
            label="URL name"
            htmlFor={fid("slug")}
            error={err("slug").error}
            hint={`Used in the web address: /products/…/${slug || "basmati-rice-25kg"}`}
          >
            <input
              id={fid("slug")}
              name="slug"
              autoCapitalize="none"
              autoCorrect="off"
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

      <Section title="Description">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="English" htmlFor={fid("descriptionEn")} optional error={err("descriptionEn").error}>
            <textarea id={fid("descriptionEn")} name="descriptionEn" defaultValue={product?.descriptionEn} rows={5} className={textareaClass} {...err("descriptionEn").props} />
          </Field>
          <Field label="Nepali" htmlFor={fid("descriptionNe")} optional error={err("descriptionNe").error}>
            <textarea id={fid("descriptionNe")} name="descriptionNe" lang="ne" defaultValue={product?.descriptionNe} rows={5} className={textareaClass} {...err("descriptionNe").props} />
          </Field>
        </div>
      </Section>

      <Section title="Photos">
        <ProductPhotos
          ref={photosRef}
          id={fid("photos")}
          initial={product?.photos ?? []}
          productName={nameEn}
          error={errors.photos}
          onBusyChange={setPhotosBusy}
        />
      </Section>

      <Section
        title="Price and ordering"
        description="Choose next to the price whether buyers see it as an estimate or as the real price. The invoice uses the price at the time of the order."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Price (NPR per unit)"
            htmlFor={fid("price")}
            optional
            error={err("price").error}
            hint={
              <>
                {priceType === "real" ? (
                  <>
                    Buyers see <strong className="font-semibold text-foreground">Price</strong>. Use it only when this is the final price.
                  </>
                ) : (
                  <>
                    Buyers see <strong className="font-semibold text-foreground">Estimated price</strong>, and are told the final price is confirmed
                    with the order.
                  </>
                )}{" "}
                Leave the price empty to show “Ask for price”.
              </>
            }
          >
            {/* Side by side when there is room; on a narrow phone the dropdown moves under the price. */}
            <div className="flex flex-wrap gap-2">
              <input
                id={fid("price")}
                name="price"
                inputMode="decimal"
                defaultValue={price}
                className={cn(inputClass, "w-auto min-w-36 flex-[999_1_9rem] tabular-nums")}
                {...err("price").props}
              />
              <select
                name="realPrice"
                aria-label="Price type"
                value={priceType}
                onChange={(e) => setPriceType(e.target.value === "real" ? "real" : "estimate")}
                className={cn(inputClass, "w-auto flex-auto pr-8")}
              >
                <option value="estimate">Estimated price</option>
                <option value="real">Real price</option>
              </select>
            </div>
          </Field>
          <Field label="Minimum order quantity" htmlFor={fid("minOrderQty")} optional error={err("minOrderQty").error}>
            <input
              id={fid("minOrderQty")}
              name="minOrderQty"
              inputMode="decimal"
              defaultValue={product?.minOrderQty ?? ""}
              className={`${inputClass} tabular-nums`}
              {...err("minOrderQty").props}
            />
          </Field>
        </div>
        <div className="mt-5 flex flex-col gap-3">
          <Checkbox name="inStock" defaultChecked={product?.inStock ?? true} label="In stock" hint="Out-of-stock products stay visible but can't be ordered." />
          <Checkbox name="cartBlocked" defaultChecked={product?.cartBlocked ?? false} label="Quote only" hint="Hide “Add to cart” for this product; buyers can still request a quote." />
          <Checkbox name="availableForExport" defaultChecked={product?.availableForExport ?? false} label="Available for export" hint="Buyers outside Nepal can order it. Leave off unless export of this product is allowed." />
        </div>
      </Section>

      <Section
        title="Visibility"
        description={
          product?.status === "PUBLISHED"
            ? "Published: shown on the website. “Move to drafts” hides it again."
            : "Drafts are hidden from the website until you publish them."
        }
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Sort order" htmlFor={fid("sortOrder")} error={err("sortOrder").error} hint="Lower numbers appear first in the category.">
            <input id={fid("sortOrder")} name="sortOrder" type="number" min={0} step={1} defaultValue={product?.sortOrder ?? 0} className={`${inputClass} tabular-nums`} />
          </Field>
        </div>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 px-4 py-4 backdrop-blur md:-mx-10 md:px-10">
        {/* The first button is also what Enter in a field presses. */}
        <button type="submit" name="status" value="PUBLISHED" disabled={busy} className={buttonClass.primary}>
          {busyLabel("PUBLISHED") ?? (!product ? "Create product" : product.status === "DRAFT" ? "Publish product" : "Save changes")}
        </button>
        <button type="submit" name="status" value="DRAFT" disabled={busy} className={buttonClass.outline}>
          {busyLabel("DRAFT") ?? (product?.status === "PUBLISHED" ? "Move to drafts" : product ? "Save draft" : "Save as draft")}
        </button>
        <Link href="/admin/products" className={buttonClass.ghost}>
          {product ? "Back to products" : "Cancel"}
        </Link>
        <p className="text-sm text-muted-foreground">
          {state.status === "saved" && `Saved at ${timeFormat.format(state.at)}.`}
        </p>
        {publicHref && (
          <Link href={publicHref} target="_blank" className="-my-3 ml-auto py-3 text-sm text-primary hover:underline">
            View on website
          </Link>
        )}
      </div>
    </form>
  );
}
