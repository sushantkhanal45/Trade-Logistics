"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitContact, type ContactFormState } from "@/actions/contact";
import type { Dictionary } from "@/i18n/dictionaries";
import type { QuoteProductOption } from "@/lib/quote";
import { fieldErrors, type FieldErrors } from "@/lib/validation/common";
import { contactSchema, type ContactTopic } from "@/lib/validation/contact";
import { cn } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";
import { useCart } from "@/store/cart";
import { Field, FormAlert, Honeypot, SubmitButton } from "@/components/forms/Field";
import { RequiredNote } from "@/components/forms/FormSection";
import { FormSuccess, SecondaryButton } from "@/components/forms/FormSuccess";

type ContactFormProps = {
  labels: Dictionary["contact"];
  /** Product names and units, to write the cart into the message. */
  options: QuoteProductOption[];
  initialTopic: ContactTopic;
  /** From a product page: the message starts with that product. */
  initialMessage?: string;
  /** From the cart: the message starts with the cart's products. */
  fromCart: boolean;
  /** Main WhatsApp number from Admin → Settings; null hides the WhatsApp button. */
  whatsappNumber: string | null;
};

const initialState: ContactFormState = { status: "idle" };

/**
 * Next.js keeps this page's state after the visitor leaves it. Each new visit through a link
 * starts a new form, so an earlier message's reference number or an old cart list never shows
 * again; the Back button still returns to the form as it was.
 */
export function ContactForm(props: ContactFormProps) {
  const { bfcacheId } = useRouter();
  return <ContactFormVisit key={bfcacheId} {...props} />;
}

/** Remounting on "Send another" clears the action state and every field. */
function ContactFormVisit(props: ContactFormProps) {
  const [round, setRound] = useState(0);
  return (
    <ContactFormRound
      key={round}
      {...props}
      initialMessage={round === 0 ? props.initialMessage : undefined}
      fromCart={props.fromCart && round === 0}
      onReset={() => setRound((r) => r + 1)}
    />
  );
}

/** One layout for every topic: what it is about, how to reach the sender, then the message. */
function ContactFormRound({
  labels: t,
  options,
  initialTopic,
  initialMessage,
  fromCart,
  whatsappNumber,
  onReset,
}: ContactFormProps & { onReset: () => void }) {
  const [state, formAction, pending] = useActionState(submitContact, initialState);
  const [topic, setTopic] = useState<ContactTopic>(initialTopic);
  const [message, setMessage] = useState(initialMessage ?? "");
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const cartItems = useCart((s) => s.items);
  const [cartWritten, setCartWritten] = useState(false);

  // Coming from the cart: write its products into the message once. The cart lives in the
  // browser, so this can only happen after it has loaded.
  useEffect(() => {
    if (!fromCart || cartWritten || cartItems.length === 0) return;
    const byId = new Map(options.map((o) => [o.id, o]));
    const lines = cartItems.flatMap((i) => {
      const o = byId.get(i.productId);
      return o ? [`- ${o.name}: ${i.quantity} × ${o.unit}`] : [];
    });
    if (lines.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from the browser-only cart
    setMessage(`${t.prefillIntro}\n${lines.join("\n")}\n`);
    setCartWritten(true);
  }, [fromCart, cartWritten, cartItems, options, t.prefillIntro]);

  const errors = clientErrors ?? (state.status === "invalid" ? state.errors : {});
  const errorText = (key: string) => {
    const e = errors[key];
    return e ? t.errors[e] : undefined;
  };

  // Runs after the error messages render, so the first invalid field exists to receive focus.
  useEffect(() => {
    if (clientErrors || state.status === "invalid") {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    }
  }, [clientErrors, state]);

  if (state.status === "success") {
    const waHref = whatsappLink(whatsappNumber, t.whatsappMessage.replace("{ref}", state.refNo));
    return (
      <FormSuccess title={t.successTitle} refLabel={t.successText} refNo={state.refNo} next={t.successNext}>
        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-lg"
          >
            {t.successWhatsApp}
          </a>
        )}
        <SecondaryButton onClick={onReset}>{t.newMessage}</SecondaryButton>
      </FormSuccess>
    );
  }

  const topicInfo = t.topics.find((x) => x.value === topic) ?? t.topics[0];

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const form = new FormData(e.currentTarget);
        const get = (k: string) => form.get(k) ?? "";
        const result = contactSchema.safeParse({
          topic,
          name: get("name"),
          mobile: get("mobile"),
          email: get("email"),
          message: get("message"),
        });
        if (result.success) {
          setClientErrors(null);
          return;
        }
        e.preventDefault();
        setClientErrors(fieldErrors(result.error.issues));
      }}
      className="space-y-5"
    >
      {(clientErrors || state.status === "invalid" || state.status === "error" || state.status === "tooMany") && (
        <FormAlert>
          {clientErrors || state.status === "invalid"
            ? t.errors.summary
            : state.status === "tooMany"
              ? t.tooMany
              : t.errors.server}
        </FormAlert>
      )}
      <Honeypot />
      <RequiredNote>{t.requiredNote}</RequiredNote>

      {/* One card, in this order: what it is about, who is writing, then the message. */}
      <div className="surface grid min-w-0 gap-5 p-5 sm:grid-cols-2 md:p-7">
        <Field
          label={t.topicLabel}
          name="topic"
          hint={topicInfo.hint}
          error={errorText("topic")}
          className="sm:col-span-2"
        >
          {(props) => (
            <select
              {...props}
              value={topic}
              onChange={(e) => setTopic(e.target.value as ContactTopic)}
              className={cn(props.className, "cursor-pointer")}
            >
              {t.topics.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label={t.name} name="name" error={errorText("name")}>
          {(props) => <input {...props} autoComplete="name" maxLength={80} />}
        </Field>
        <Field label={t.mobile} name="mobile" hint={t.mobileHint} error={errorText("mobile")}>
          {(props) => <input {...props} type="tel" inputMode="tel" autoComplete="tel" maxLength={24} />}
        </Field>
        <Field label={t.email} optional={t.optional} name="email" error={errorText("email")} className="sm:col-span-2">
          {(props) => <input {...props} type="email" autoComplete="email" maxLength={120} />}
        </Field>

        {cartWritten && (
          <p className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm sm:col-span-2">{t.fromCart}</p>
        )}
        <Field label={t.message} name="message" error={errorText("message")} className="sm:col-span-2">
          {(props) => (
            <textarea
              {...props}
              rows={5}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.messagePlaceholder}
              className={cn(props.className, "h-auto py-3")}
            />
          )}
        </Field>

        <div className="flex flex-col gap-4 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{t.privacy}</p>
          <SubmitButton pending={pending} label={t.submit} pendingLabel={t.submitting} />
        </div>
      </div>
    </form>
  );
}
