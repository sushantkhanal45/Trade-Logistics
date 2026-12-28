"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AlertCircle, Info, Trash2 } from "lucide-react";
import { getCartProducts } from "@/actions/cart";
import { placeOrder, type CheckoutState } from "@/actions/checkout";
import { findLineProblems, linePaisa, type LineProblem } from "@/lib/checkout-lines";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ProductSummary } from "@/lib/catalog";
import { HOME_COUNTRY } from "@/lib/countries";
import { preferredDateRange } from "@/lib/calendar-day";
import { formatInrApprox, formatNpr, formatQuantity } from "@/lib/format";
import { FormSection, RequiredNote } from "@/components/forms/FormSection";
import { cn } from "@/lib/utils";
import { fieldErrors, type FieldErrors } from "@/lib/validation/common";
import { checkoutSchema } from "@/lib/validation/checkout";
import { useCart } from "@/store/cart";
import { Field, FormAlert, Honeypot, SubmitButton } from "@/components/forms/Field";
import { ProductImage } from "@/components/product/ProductImage";

type Labels = Dictionary["checkout"];

const initialState: CheckoutState = { status: "idle" };
const subscribe = () => () => {};
/**
 * Three h-44 placeholder blocks with two space-y-6 gaps: 3 × 11rem + 2 × 1.5rem. Tall
 * enough that on a phone the footer starts below the screen, so the real form replacing
 * the placeholder doesn't move anything in view either.
 */
const CHECKOUT_PLACEHOLDER_HEIGHT = "min-h-[36rem]";

export function CheckoutForm({
  locale,
  countries,
  inrRate,
  labels: t,
}: {
  locale: Locale;
  countries: { code: string; name: string }[];
  inrRate: number;
  labels: Labels;
}) {
  const router = useRouter();
  const items = useCart((s) => s.items);
  const removeItem = useCart((s) => s.remove);
  const clearCart = useCart((s) => s.clear);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);

  const [state, formAction, pending] = useActionState(placeOrder, initialState);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  // Counts attempts to order with blocked items, so the message is announced each time.
  const [blockedTries, setBlockedTries] = useState(0);
  const fixCartId = useId();
  const [country, setCountry] = useState(HOME_COUNTRY);
  const dateRange = useSyncExternalStore(subscribeNever, browserDateRange, noDateRange);
  const [fulfilment, setFulfilment] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const formRef = useRef<HTMLFormElement>(null);

  const domestic = country === HOME_COUNTRY;
  const effectiveFulfilment = domestic ? fulfilment : "DELIVERY";

  // Live prices and availability. Reloaded when the server says something changed.
  const ids = useMemo(() => items.map((i) => i.productId).sort().join(","), [items]);
  const reloadKey = state.status === "priceChanged" || state.status === "cartChanged" ? state : null;
  const [products, setProducts] = useState<Map<string, ProductSummary> | null>(null);
  // After success the cart is cleared while we navigate away; a reload then would be cut off mid-request.
  const placed = state.status === "success";
  useEffect(() => {
    if (!hydrated || placed) return;
    let cancelled = false;
    getCartProducts({ ids: ids ? ids.split(",") : [], locale }).then((list) => {
      if (!cancelled) setProducts(new Map(list.map((p) => [p.id, p])));
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, placed, ids, locale, reloadKey]);

  // Order placed: the cart is done; go to the order's private page.
  useEffect(() => {
    if (state.status !== "success") return;
    clearCart();
    router.replace(`/${locale}/order/${state.orderNo}?t=${encodeURIComponent(state.token)}`);
  }, [state, clearCart, router, locale]);

  const errors = clientErrors ?? (state.status === "invalid" ? state.errors : {});
  const errorText = (key: string) => {
    const e = errors[key];
    return e ? t.errors[e] : undefined;
  };

  useEffect(() => {
    if (clientErrors || state.status === "invalid") {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    }
  }, [clientErrors, state]);

  // The cart is only known in the browser, so the first paint is a placeholder. It is
  // exactly as tall as the empty-cart card (CHECKOUT_PLACEHOLDER_HEIGHT) so that swapping
  // one for the other doesn't move the footer.
  if (!hydrated || (items.length > 0 && products === null)) {
    return (
      <div className={cn("mt-8 grid gap-8 lg:grid-cols-[1fr_400px]", CHECKOUT_PLACEHOLDER_HEIGHT)} aria-busy="true">
        <p className="sr-only">{t.loading}</p>
        <div className="space-y-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
        <div className="hidden h-80 animate-pulse rounded-2xl border border-border bg-card lg:block" />
      </div>
    );
  }
  if (items.length === 0 && state.status !== "success") {
    return (
      <div
        className={cn(
          "mt-8 flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center",
          CHECKOUT_PLACEHOLDER_HEIGHT,
        )}
      >
        <p className="text-lg font-semibold">{t.empty}</p>
        <Link
          href={`/${locale}/products`}
          className="btn btn-primary btn-lg mt-5"
        >
          {t.browse}
        </Link>
      </div>
    );
  }

  // The same rules the server applies (lib/checkout-lines), checked here as the buyer
  // changes country. The server's answer still counts: its catalogue may be newer than
  // the one loaded on this page. Only "not for export" is re-decided here, because it
  // depends on the country the buyer can change back.
  const serverProblems = state.status === "cartChanged" ? state.problems : {};
  const localProblems = findLineProblems(items, products ?? new Map(), domestic);
  const lines = items.map((item) => {
    const p = products?.get(item.productId);
    const fromServer = serverProblems[item.productId];
    const problem: LineProblem | undefined =
      localProblems[item.productId] ?? (fromServer === "notForExport" ? undefined : fromServer);
    const total = problem || p?.price == null ? 0 : linePaisa(p.price, item.quantity).lineTotalPaisa;
    return { item, product: p, problem, totalPaisa: total };
  });
  const blocked = lines.some((l) => l.problem);
  // Only say "prices are estimates" when at least one item's price is an estimate.
  const allReal = lines.length > 0 && lines.every((l) => l.product?.realPrice);
  const subtotalPaisa = lines.reduce((sum, l) => sum + l.totalPaisa, 0);
  const subtotal = subtotalPaisa / 100;
  const payload = lines.map((l) => ({ productId: l.item.productId, quantity: l.item.quantity }));

  const notice =
    state.status === "priceChanged"
      ? t.priceChanged
      : state.status === "cartChanged"
        ? t.cartChanged
        : state.status === "tooMany"
          ? t.tooMany
          : state.status === "error"
            ? t.errors.server
            : clientErrors || state.status === "invalid"
              ? t.errors.summary
              : null;

  return (
    <form
      ref={formRef}
      noValidate
      // Submitted by hand rather than through `action`: React resets a form after its action
      // runs, and a buyer whose price changed must not lose everything they typed.
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const get = (k: string) => String(form.get(k) ?? "");
        const result = checkoutSchema.safeParse({
          country: get("country"),
          name: get("name"),
          phone: get("phone"),
          email: get("email"),
          fulfilment: get("fulfilment"),
          address: get("address"),
          city: get("city"),
          region: get("region"),
          postalCode: get("postalCode"),
          preferredDate: get("preferredDate"),
          notes: get("notes"),
          whatsappConsent: form.get("whatsappConsent") === "on",
          termsAccepted: form.get("termsAccepted") === "on",
          lines: payload,
        });
        if (blocked) {
          // Say why nothing happened, and take the buyer to the first item to remove. Field
          // errors wait until the cart is fixed, so focus isn't pulled to a field instead.
          setBlockedTries((n) => n + 1);
          formRef.current?.querySelector<HTMLElement>("[data-blocked-item]")?.focus();
          return;
        }
        if (!result.success) {
          setClientErrors(fieldErrors(result.error.issues));
          return;
        }
        setClientErrors(null);
        startTransition(() => formAction(form));
      }}
      className="mt-8 grid gap-6 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-8"
    >
      <div className="space-y-6">
        {notice && <FormAlert>{notice}</FormAlert>}
        <Honeypot />
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="lines" value={JSON.stringify(payload)} />
        <RequiredNote>{t.requiredNote}</RequiredNote>
        <input type="hidden" name="seenSubtotalPaisa" value={subtotalPaisa} />

        <FormSection number={1} title={t.countrySection} className="space-y-4">
          <Field label={t.country} name="country" error={errorText("country")}>
            {(props) => (
              <select
                {...props}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                autoComplete="country"
                className={cn(props.className, "bg-card")}
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {!domestic && (
            <p className="flex items-start gap-2.5 rounded-lg bg-primary/5 px-4 py-3 text-sm text-foreground">
              <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2} />
              {t.abroadNote}
            </p>
          )}
        </FormSection>

        <FormSection number={2} title={t.contactSection} className="grid gap-5 sm:grid-cols-2">
          <Field label={t.name} name="name" error={errorText("name")}>
            {(props) => <input {...props} autoComplete="name" maxLength={80} />}
          </Field>
          <Field
            key={domestic ? "np" : "intl"}
            label={domestic ? t.phoneNepal : t.phoneAbroad}
            hint={domestic ? t.phoneNepalHint : t.phoneAbroadHint}
            name="phone"
            error={errorText("phone")}
          >
            {(props) => <input {...props} type="tel" inputMode="tel" autoComplete="tel" maxLength={24} />}
          </Field>
          <Field
            label={t.email}
            optional={t.optional}
            hint={domestic ? undefined : t.emailHintAbroad}
            name="email"
            error={errorText("email")}
            className="sm:col-span-2"
          >
            {(props) => <input {...props} type="email" autoComplete="email" maxLength={120} />}
          </Field>
        </FormSection>

        <FormSection number={3} title={domestic ? t.fulfilmentSection : t.delivery} className="space-y-5">
          {domestic ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {(["DELIVERY", "PICKUP"] as const).map((option) => (
                <label
                  key={option}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors duration-200",
                    fulfilment === option ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-card hover:border-primary/50",
                  )}
                >
                  <input
                    type="radio"
                    name="fulfilment"
                    value={option}
                    checked={fulfilment === option}
                    onChange={() => setFulfilment(option)}
                    className="mt-1 size-4 accent-[var(--color-primary)]"
                  />
                  <span>
                    <span className="block font-medium">{option === "DELIVERY" ? t.delivery : t.pickup}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      {option === "DELIVERY" ? t.deliveryHint : t.pickupHint}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <input type="hidden" name="fulfilment" value="DELIVERY" />
          )}

          {effectiveFulfilment === "DELIVERY" &&
            (domestic ? (
              <Field label={t.addressNepal} hint={t.addressNepalHint} name="address" error={errorText("address")}>
                {(props) => <input {...props} autoComplete="street-address" maxLength={200} />}
              </Field>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label={t.addressAbroad} name="address" error={errorText("address")} className="sm:col-span-2">
                  {(props) => <input {...props} autoComplete="street-address" maxLength={200} />}
                </Field>
                <Field label={t.city} name="city" error={errorText("city")}>
                  {(props) => <input {...props} autoComplete="address-level2" maxLength={80} />}
                </Field>
                <Field label={t.region} optional={t.optional} name="region" error={errorText("region")}>
                  {(props) => <input {...props} autoComplete="address-level1" maxLength={80} />}
                </Field>
                <Field label={t.postalCode} optional={t.optional} name="postalCode" error={errorText("postalCode")}>
                  {(props) => <input {...props} autoComplete="postal-code" maxLength={20} />}
                </Field>
              </div>
            ))}

          <Field
            label={effectiveFulfilment === "PICKUP" ? t.preferredDatePickup : t.preferredDateDelivery}
            optional={t.optional}
            hint={t.preferredDateHint}
            name="preferredDate"
            error={errorText("preferredDate")}
          >
            {(props) => (
              <input {...props} type="date" min={dateRange?.min} max={dateRange?.max} className={cn(props.className, "sm:max-w-xs")} />
            )}
          </Field>

          <Field label={t.notes} optional={t.optional} name="notes" error={errorText("notes")}>
            {(props) => (
              <textarea
                {...props}
                rows={3}
                maxLength={500}
                placeholder={t.notesPlaceholder}
                className={cn(props.className, "h-auto py-3")}
              />
            )}
          </Field>
        </FormSection>

        <FormSection number={4} title={t.confirmSection} className="space-y-4">
          <Consent name="whatsappConsent" label={t.whatsappConsent} error={errorText("whatsappConsent")} />
          <Consent
            name="termsAccepted"
            label={withLink(t.termsAccepted, "{terms}", (
              // New tab, so the filled-in form isn't lost.
              <Link href={`/${locale}/legal/terms`} target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-2">
                {t.termsLink}
              </Link>
            ))}
            error={errorText("termsAccepted")}
          />
        </FormSection>
      </div>

      <aside aria-label={t.summaryTitle} className="rounded-2xl border border-border bg-card p-5 md:p-6 lg:sticky lg:top-[calc(var(--header-h,8rem)+1rem)] lg:transition-[top] lg:duration-200">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold">{t.summaryTitle}</h2>
          <Link href={`/${locale}/cart`} className="-my-3 py-3 text-sm font-medium text-primary hover:underline">
            {t.edit}
          </Link>
        </div>
        <ul className="mt-4 divide-y divide-border">
          {lines.map(({ item, product, problem, totalPaisa }) => (
            <li key={item.productId} className="flex items-start gap-3 py-3">
              <ProductImage
                src={product?.imageUrl ?? null}
                alt=""
                categoryIcon={product?.categoryIcon}
                className="size-14 shrink-0 rounded-md border border-border"
                sizes="56px"
              />
              <div className="min-w-0 flex-1">
                <p className={cn("font-medium", problem && "text-muted-foreground line-through")}>
                  {product?.name ?? "—"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatQuantity(item.quantity, product?.unit ?? "", locale)}
                </p>
                {problem && <p className="mt-1 text-sm text-destructive">{t[problem]}</p>}
              </div>
              {problem ? (
                <button
                  type="button"
                  data-blocked-item
                  onClick={() => removeItem(item.productId)}
                  aria-label={t.remove.replace("{name}", product?.name ?? "")}
                  className="grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 aria-hidden className="size-4" strokeWidth={1.5} />
                </button>
              ) : (
                <p className="shrink-0 font-medium tabular-nums">{formatNpr(totalPaisa / 100, locale)}</p>
              )}
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt>{t.subtotal}</dt>
            <dd>{formatNpr(subtotal, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>{t.delivery_charge}</dt>
            <dd className="text-right text-muted-foreground">
              {effectiveFulfilment === "PICKUP" ? "—" : domestic ? t.deliveryLater : t.freightLater}
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-border pt-4">
          <p className="font-medium">{t.total}</p>
          <p className="text-2xl font-bold tabular-nums">{formatNpr(subtotal, locale)}</p>
        </div>
        {country === "IN" && (
          <p className="mt-1 text-right text-sm text-muted-foreground">
            {t.inrApprox
              .replace("{amount}", formatInrApprox(subtotal, inrRate, locale))
              .replace("{rate}", String(inrRate))}
          </p>
        )}
        {!allReal && <p className="mt-3 text-xs text-muted-foreground">{t.estimateNote}</p>}
        {blocked && (
          // Remounted on each blocked attempt (key) so screen readers announce it again.
          <p key={blockedTries} id={fixCartId} role={blockedTries > 0 ? "alert" : undefined} className="mt-3 text-sm text-destructive">
            {t.fixCart}
          </p>
        )}

        <div className="mt-6 [&>button]:w-full">
          <SubmitButton
            pending={pending || state.status === "success"}
            label={t.placeOrder}
            pendingLabel={t.placingOrder}
            tone="accent"
            describedBy={blocked ? fixCartId : undefined}
          />
        </div>
      </aside>
    </form>
  );
}

// The date field's limits: today in Nepal up to a year ahead. Read in the browser only, as
// "today" can't be baked into the prerendered page; the server checks the date again anyway.
let cachedRange: { min: string; max: string } | null = null;
const subscribeNever = () => () => {};
const noDateRange = () => null;
function browserDateRange() {
  const fresh = preferredDateRange();
  // Same object while the day is unchanged, as useSyncExternalStore requires.
  if (cachedRange?.min !== fresh.min) cachedRange = fresh;
  return cachedRange;
}

/** Puts a link where the placeholder sits in translated text, so word order stays the translator's. */
function withLink(text: string, placeholder: string, link: React.ReactElement): React.ReactNode {
  const [before, after = ""] = text.split(placeholder);
  return (
    <>
      {before}
      {link}
      {after}
    </>
  );
}

function Consent({ name, label, error }: { name: string; label: React.ReactNode; error?: string }) {
  const errorId = `${name}-error`;
  return (
    <div>
      <label
        className={cn(
          "flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors duration-200 has-[:checked]:border-primary has-[:checked]:bg-primary/5",
          error ? "border-destructive" : "border-border hover:border-primary/50",
        )}
      >
        <input
          type="checkbox"
          name={name}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]"
        />
        <span className="text-sm leading-relaxed">{label}</span>
      </label>
      {error && (
        <p id={errorId} className="mt-1.5 flex items-start gap-1.5 text-sm text-destructive">
          <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
          {error}
        </p>
      )}
    </div>
  );
}
