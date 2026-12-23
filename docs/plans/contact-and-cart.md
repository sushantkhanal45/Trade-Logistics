# Plan: contact and cart (draft for review)

Status: **draft, nothing built yet.** Read it, change it, then approve before any work starts.

Goal: fewer forms for the customer, and a cart that never loses a buyer who isn't ready to pay.

---

## 1. Where we are today

| Area | Today |
|---|---|
| Forms | Three separate forms: **Contact** (`/contact`), **Request a quote** (`/quote`), **Import & export inquiry** (`/import-export`). Each saves a different record type (`Inquiry` type CONTACT, `QuoteRequest`, `Inquiry` type TRADE). |
| Cart | Cart → Checkout → order created → order page shows the payment QR → buyer enters the transaction ID. Only one way out of the cart: **pay**. |
| Payment QR | Already uploaded from **Admin → Settings**. Stored in the database (not a public file), admin-only, change is written to the audit log. Shown on the order page with account name and number. |
| Enquiries in admin | Separate admin pages for quotes and enquiries. |
| Google Sheet | Every order, quote and inquiry is always queued for the sheet (one tab per month). No on/off switch. |

Problems:
- Three forms ask for the same details (name, mobile, email) and make the buyer choose a form before they've chosen what they want.
- A new buyer who doesn't trust the site yet has no way out of the cart except paying. They leave, and the cart is lost.

---

## 2. One contact form instead of three

Remove **Request a quote** and the separate **trade inquiry form**. Keep one form on `/contact`, with a dropdown at the top.

**"What is this about?"** (required)

| Option | Extra fields shown |
|---|---|
| Buying products | Product list (product, quantity, unit; "add another item"), delivery location. Replaces the quote form. |
| Import / export | Goods, quantity, from (origin), to (destination), business name. Replaces the trade form. |
| Something else | None. |

Common fields for all: name, mobile, email (optional), message.

How the rest of the site links in:
- Every "Request a quote" button becomes **"Ask about this"** or **"Contact us"**, linking to `/contact?topic=buying` (plus `&product=<slug>` from a product page, so that product is already in the list).
- `/import-export` stays as an information page. Its button goes to `/contact?topic=trade`.
- Old links keep working: `/quote` redirects to `/contact?topic=buying`, `/import-export#inquiry` to `/contact?topic=trade`.
- The header button "Request a Quote" becomes **"Contact us"** (or "Get a price"; see question 1).

In the admin, every submission lands in **one Enquiries inbox** with a **Topic** column and filter (Buying / Import-export / Other / Cart request; see section 3).

---

## 3. Cart: three ways to finish

On the cart page, the buyer sees the **estimate preview beside the cart list**, like a small invoice, so the price is clear before they decide anything. Under it they pick one of three ways to finish. Each is a full, honest path; none is hidden.

```
Desktop                                              Phone (stacked)
┌──────────────────────────┬───────────────────────┐  ┌───────────────────────┐
│ Cart items               │  ESTIMATE             │  │ Cart items            │
│  Basmati Rice  2 × 3,200 │  EST-2083-09-00012    │  │  …                    │
│  OPC Cement   10 × 830   │  date · items · total │  ├───────────────────────┤
│  …  (qty +/−, remove)    │  "Estimated price.    │  │ ESTIMATE (preview)    │
│                          │   Actual price may    │  │  … same as desktop …  │
│                          │   vary."              │  │ [Share on WhatsApp]   │
│                          │  [Share on WhatsApp]  │  │ [Download]            │
│                          │  [Download]           │  ├───────────────────────┤
│                          ├───────────────────────┤  │ [Pay now by QR]       │
│                          │ [Pay now by QR]       │  │ [Send my cart,        │
│                          │ [Send my cart,        │  │  call me back]        │
│                          │  call me back]        │  └───────────────────────┘
└──────────────────────────┴───────────────────────┘
```

- **Pay now by QR** → existing checkout and payment QR.
- **Share on WhatsApp / Download** → the estimate image, to continue the conversation with the owner.
- **Send my cart, call me back** → short form → Enquiries and/or Google Sheet.

### Estimate preview (shown on the cart page)
Looks like a simple invoice, so buyers trust it, but is clearly marked as an estimate everywhere:
- Heading **"ESTIMATE"** (never "Invoice" or "Bill"), with a light "ESTIMATE" watermark across it.
- Firm name and logo, estimate number, date.
- Items: name, quantity and unit, unit price, line total. Products without a price show "Price on request" and are left out of the total.
- **Estimated total**, labelled as estimated.
- A clear notice box: **"This is an estimated price. The actual price may vary with stock, quantity and delivery. The firm confirms the final price before you pay."** (Nepali version too.)
- Updates live as the buyer changes quantities or removes items.

### A. Pay now by QR (exists today)
No change to the flow: checkout → order → payment QR → transaction ID → owner verifies. Only the page design gets polished.

### B. Share the estimate on WhatsApp (new)
For buyers who don't want to pay on the site yet and would rather talk to the owner first.
1. **Share on WhatsApp** turns the preview into an **image** (PNG) with the same content and the same "estimated price, may vary" notice printed on it, so the notice travels with the picture.
2. On phones, it opens the phone's share sheet with the image attached; the buyer picks WhatsApp and sends it in one tap. On computers: **Download** the image, then **Open WhatsApp** (WhatsApp Web or the desktop app) to attach it.
3. A pre-filled message goes with it: "Hello, I'd like to order. Estimate EST-2083-09-00012, estimated total NPR 12,450."
4. The estimate is **saved** when it's shared or downloaded (items and prices only, no personal details), so the owner can open `EST-…` in the admin, see exactly what the buyer saw, and turn it into an order.

Prices on the image come from the server, not from the buyer's browser, so they can't be edited before the picture is made. If a price changed since the item went in the cart, the preview shows the new price and says so.

### C. Send my cart, call me back (new)
For buyers who don't want to pay yet or start a chat.
1. Short form: name, mobile, delivery location, preferred time to call (optional), note (optional).
2. Saved as an enquiry with topic **Cart request**, with the full cart (items, quantities, estimated prices).
3. Goes to the admin Enquiries inbox and/or the Google Sheet (section 4).
4. Buyer sees: "We've received your list. We'll call you on 98XXXXXXXX." Their cart stays in the browser so they can still pay later.

Later improvement: an admin button **"Convert to order"** on a cart request or estimate, which creates the order and gives the owner a payment link to send on WhatsApp.

---

## 4. Enquiry delivery switches (admin)

In **Admin → Enquiries**, two switches at the top:

```
Where should new enquiries go?
[ON ]  Admin inbox
[ON ]  Google Sheet
```

- Both on: each enquiry shows in the admin inbox **and** is written to the sheet.
- Only one can be off at a time. The page won't let the owner turn off the last one, saying "Keep at least one on so enquiries aren't lost." The server checks this too, not just the page.
- A switch change is written to the audit log.
- The switches apply to all enquiry topics (Buying, Import/export, Other, Cart request). Orders are not affected: orders always show in the admin and always go to the sheet (FR-16, FR-17).

**Behind the scenes (important):** the database always keeps the enquiry, even with the inbox switched off, because the sheet is written in the background and retried if Google is down. With the inbox off, enquiries are hidden from the inbox, and the owner can still find them under "Show hidden". Deleting them would lose enquiries whenever the sheet fails. See question 4.

---

## 5. Payment QR: keeping it safe

What's already in place:
- Only a signed-in admin can change it. The session cookie is `httpOnly` and `secure` in production, and sign-in locks out after repeated wrong passwords.
- Uploads are checked (real PNG/JPG/WebP, size limit), and the image is stored in the database, not in a public file anyone could overwrite.
- Every change is recorded in the audit log (who and when, replaced or removed).
- The page shows the account name, and step 2 of the payment steps tells the buyer to check the name in their banking app before paying.

To add:

| Risk | Protection |
|---|---|
| Someone gets into an admin account and swaps the QR | **Confirm password again** before saving a new QR or bank details. **Two-step sign-in** (authenticator app code) for the admin. |
| A swap goes unnoticed | **Alert the owner** by email (and WhatsApp once set up) every time the QR or account details change: "Payment QR changed at 10:42." Show **"Last changed on … by …"** and a short **fingerprint** of the image in Settings. |
| Bad change | Keep the **previous QR** so the owner can restore it in one click. |
| Traffic intercepted or altered on the way | HTTPS only, with **HSTS** (browsers refuse plain HTTP), and a strict **Content Security Policy** so no outside script can run on the payment page and change the QR. The QR is served from our own domain only. |
| Old QR shown from a cache | Payment pages are never cached by the CDN. |
| Fake site or fake QR sent to buyers | The payment page and the estimate image both say "Pay only to **<account name>**. We never send a different QR on WhatsApp." The account name is set in admin. |

---

## 6. Who builds what (work split)

| Part | Sujal (UI) | Sushant (data, integrations) |
|---|---|---|
| One contact form with topic dropdown | Form layout, dropdown, fields that appear per topic, prefill from `?topic=` and `?product=` | Merge the three save actions into one, the topic field, validation, redirects from `/quote` |
| Cart three ways to finish | Cart page with the estimate preview beside the items, share/download buttons, call-back form | Estimate record and number, server pricing, estimate image (PNG), cart request saving |
| Admin Enquiries | One inbox design with topic filter, the two switches, "at least one on" message | Settings for the switches, the server check, routing to inbox and sheet, audit log |
| Payment QR safety | Settings screen: password prompt, last changed, fingerprint, restore button, buyer-facing warning text | Password re-check, two-step sign-in, change alerts, history, HSTS/CSP headers, no-cache |
| PRD | — | Update FR-03, FR-07 (merged into contact), FR-12/13 (cart options), FR-14 (QR safety), FR-17 (switches) once the client agrees |

---

## 7. Suggested order

1. **Agree this plan** with Sushant and the client (questions below).
2. **QR safety** first. It protects money, and most of it doesn't depend on the rest.
3. **One contact form** with the topic dropdown, plus redirects. Remove the quote and trade forms.
4. **Admin Enquiries**: single inbox, topic filter, two switches.
5. **Cart option C** (send my cart, call me back). Reuses the new enquiry topic.
6. **Estimate preview on the cart page, and option B** (share the estimate image on WhatsApp).
7. Later: "Convert to order" from an estimate or cart request.

Each step is its own pull request.

---

## 8. Questions to decide

1. **Header button:** "Contact us" or "Get a price"? (The second keeps a buying feel.)
2. **Estimate language:** English only (like the invoice), or follow the site language? Nepali needs a Devanagari font in the image. The "price may vary" notice should be in the buyer's language either way.
3. **Estimate image and the QR:** should the estimate image include the payment QR? Suggested: **no**. Paying from an estimate skips the order record, and the owner can't match the payment.
4. **Inbox switch off:** hide enquiries from the inbox (suggested, nothing is lost) or don't keep them at all once the sheet has them?
5. **Estimate validity:** should the image say "valid for N days"? The client hasn't given a number, so leave it out until they do.
6. **Cart request vs order:** keep "Send my cart" as an enquiry (simple), or make it an order waiting for confirmation (like international orders), so the owner works from one Orders list?
7. **Two-step sign-in:** is the owner comfortable using an authenticator app on their phone?
