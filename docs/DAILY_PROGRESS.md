# Daily Progress — Pawan International Trade and Logistics Website

Work performed each day. Newest day first.

---

## 2026-12-21 (Mon)

### Planning and requirements
- PRD finalised in one Word file (kept local, git-ignored). Updates added over the last sessions:
  - Online ordering: cart, guest checkout, payment by scanning the registered business's QR code, WhatsApp order message.
  - No buyer login in any phase; Request a Quote kept.
  - Orders, quotes and inquiries recorded in one Google Sheets file, one tab per month.
  - Admin panel for estimated product prices; invoice generated automatically from those prices when a payment is verified.
  - Floating WhatsApp button on every page confirmed; one number for phone and WhatsApp.
  - Removed timeline column and sign-off line from the milestones section; "[TBD - Confirm with Client]" shortened to "[TBD]".
- Reviewed the two certificates (`darta.jpg`, `pan.jpg`):
  - The only phone number on them (071-570286) is the issuing government office's landline, so it is **not** used on the site.
  - The PAN certificate shows a VAT (मु. अ. कर) registration date, so the firm appears VAT registered; invoices will need VAT lines.
- Decided the back end runs inside Next.js (Server Actions + Route Handlers). Express is not needed for anything in the PRD; `apps/api` can be added later if a mobile app or long-running jobs appear.

### Design
- Design direction from the UI/UX Pro Max skill: Minimalism / Swiss style.
- Colours adjusted for contrast (deep green `#047857` primary, orange `#EA580C` only for cart/order, off-white background).
- Font: Mukta (one family for English and Nepali).
- Recorded in `docs/design-system/MASTER.md`.

### Code: monorepo + web app foundation
- Repository connected to GitHub (`origin` = sushantkhanal45/Trade-Logistics). Nothing committed or pushed yet.
- Monorepo with npm workspaces: `apps/web` (Next.js), `packages/` (empty, for shared code later), `docs/`.
- `apps/web`: Next.js 16.5.3, React 19.3, TypeScript, Tailwind CSS 4, Cache Components enabled.
- Languages: `/en` and `/ne` routes using Next's built-in `[lang]` root segment + `next/root-params`; `proxy.ts` sends `/` to the visitor's language. Dictionaries in `src/i18n/dictionaries/{en,ne}.json`.
- Layout: sticky header (nav, language switch, cart count), footer with registered address, floating WhatsApp button (links to the contact page until the business number is set).
- Home page: hero, 8 category cards, "How ordering works" (cart → QR → WhatsApp), registered-business card, bulk-quote call to action.
- Placeholder pages so no link 404s: products, category pages, import & export, quote, contact, cart, privacy, terms.
- Admin area at `/admin` with its own layout (no index, English only); placeholder dashboard.
- Cart store (Zustand, saved in the browser for 7 days, no login).
- Database: first set up with Prisma 7 + PostgreSQL, then **switched to MongoDB Atlas with Mongoose 9** (client decision; Prisma 7 has no MongoDB adapter). Prisma files removed; `MONGODB_URI` replaces `DATABASE_URL`.
  - Models in `src/models/` (catalog, orders, leads, admin) cover categories, products (estimated price, unit, min qty, stock), price changes, orders and items (price snapshot), invoices (cancel and re-issue), quote requests, inquiries, admin users, settings, counters and audit log. `connectDb()` in `src/lib/db.ts`.
  - Money stored as whole paisa (integers). Order items and product images are embedded documents.
  - Invoice numbers come from `nextSequence()` inside a transaction (needs a replica set, which Atlas has). Tested: an aborted transaction leaves no gap in the numbering.
  - Seed script moved to `scripts/seed.ts`; safe to re-run.
- `.env.example` lists the settings needed (`MONGODB_URI`, WhatsApp number, site URL); real `.env` files are git-ignored.

### Code: product catalog and cart
- Products page with search (English and Nepali names, category names) and category list with product counts.
- Category pages and product detail pages: "Estimated price" per unit, unit, minimum order, out-of-stock label, breadcrumbs.
- Products without a price, out of stock, or in a blocked category (fuel/coal until the client confirms) show "Ask for price" / Request a Quote instead of Add to Cart.
- Product page buttons: Add to Cart with quantity (never below the minimum order), Request a Quote (pre-selects the product), Ask on WhatsApp (pre-filled message with product name and page link).
- Cart page: live prices fetched from the server, change quantity, remove, estimated subtotal, delivery note; checkout button disabled until checkout is built.
- Header cart badge counts different products, not units.
- Nepali prices shown as "रु. ८३०" with Devanagari digits.
- Category and product pages stream behind skeletons (`<Suspense>`), as Next 16 Cache Components requires; products added after a build still render.
- Demo seed data: 8 categories and 15 sample products, marked as demo only.
- Tested in a real browser against the earlier Postgres database: 10 bags of cement + 1 LED bulb = NPR 8,480 (correct); Nepali pages correct; no console errors.
- Re-tested on MongoDB (local test replica set): catalog, category pages (en/ne), product pages, search (including regex characters in the search text) and unknown-product 404 all work.
- Fixed a build failure: the product page's static params got `category` as undefined (it is defined on the parent page, not a layout). `getProductParams()` now returns category + slug pairs, with a placeholder when the database is empty.

### Code: Request a Quote (FR-03)
- `/en/quote` and `/ne/quote`: no login. Buyer gives name, mobile, optional email and business name, delivery location, an optional message, and up to 20 items.
- Items: pick a catalog product (the unit fills in and locks) or type anything not listed, with quantity and unit. Add and remove rows.
- Pre-filled from a product page (`?product=`, starts at the product's minimum order) or from the cart ("Request a quote instead" carries the cart lines over with their quantities).
- Validation is the same zod schema in the browser and on the server: Nepal mobile (96/97/98 + 8 digits; `+977`, spaces and dashes accepted and stripped), email lowercased, length limits, quantity above 0. Errors show under each field, with a summary at the top, and focus moves to the first wrong field.
- Server re-reads product names and units from the database, so the browser cannot change them. A hidden honeypot field drops simple spam bots.
- Saved to the `quoterequests` collection with a reference number `RFQ-YYYY-MM-NNNNN` (Nepal time; counter per month, atomic). Status starts as NEW.
- Success screen shows the reference number, what happens next, a WhatsApp button (once the number is set) and "Send another request".
- Side panel: "What happens next" in 3 steps. Removed a reply-time promise ("within one working day") and "pay on delivery" from the copy, because the client has not stated either.
- Tested in a browser against a local test database: empty submit, invalid mobile, cart prefill (2 catalog items + 1 typed item), saved record checked in the database (`RFQ-2026-12-00001`, mobile normalised, email lowercased), Nepali page at mobile width (`RFQ-2026-12-00002`), reset. No console errors.
- Not yet: copy to the Google Sheet monthly tab, and the admin list of quote requests.

### Code: Contact page (FR-06)
- `/en/contact` and `/ne/contact` replace the placeholder.
- Contact form: name, mobile, optional email, message. Same checks and spam protection as the quote form. Saved as a CONTACT inquiry with reference `INQ-YYYY-MM-NNNNN`.
- "Reach us" panel: registered address; phone/WhatsApp number (shown as "+977 98XXXXXXXX") with Call and WhatsApp buttons; email. The number and email come from settings and stay hidden until the client supplies them.
- Short link to Request a Quote for buyers with a list of goods.
- Google Map below the form, loaded only when scrolled into view, plus an "Open in Google Maps" link. It points at Yasodhara Rural Municipality, Kapilvastu, until the client gives the exact coordinates (one setting in `src/config/site.ts`).
- The WhatsApp button uses dark text: white text on WhatsApp green is too faint to read easily.
- Shared form parts (field with label/hint/error, spam trap, error banner, submit button, success panel) moved to `src/components/forms/` and reused by the quote form.
- Tested in a browser against a local test database: empty submit (errors and focus), wrong email, saved record checked in the database (`INQ-2026-12-00001`, mobile normalised), Nepali at mobile width (`INQ-2026-12-00002`), reset, map loads, and with no number or email set the call, email and WhatsApp links are hidden.

### Checks run
- `npm run typecheck` passes.
- `npm run lint` passes.
- `npm run build` passes; all pages pre-rendered for `en` and `ne`.
- `npm run build` passes after the MongoDB switch and the quote page (`/quote` partially prerendered).
- Removing Prisma also cleared the 3 `npm audit` warnings.
- Dev server: `/` redirects to `/en` or `/ne` by browser language; all pages return 200; unknown pages return 404; Nepali text renders; desktop and mobile screenshots checked.

### Issues found
- The folder name contains `&` (`Trade&Logistics-Pawan`). Windows `cmd.exe` treats `&` as a command separator, so standard npm script shims fail. Workaround: scripts in `apps/web/package.json` call Node directly. Renaming the folder (e.g. `Trade-Logistics-Pawan`) would remove the need for this.
- The design reference theme (ThemeForest "Agrigo") preview blocks automated browsers; waiting for screenshots of the parts to take ideas from.
- A nonexistent product URL shows the "not found" page with `noindex`, but returns HTTP 200 because the page streams before the check. Acceptable for now.

### Still open
- MongoDB Atlas connection string (`MONGODB_URI` in `apps/web/.env.local`).
- Business phone/WhatsApp number (needed before launch).
- Business email, office hours and exact map location for the contact page.
- Hosting (Vercel suggested).
- Product list, prices, photos, logo.

### Next
- Connect MongoDB Atlas, seed demo data, re-test on the real cluster.
- Admin login and product / estimated-price management (including the quote request list).
- Google Sheets: monthly tabs for quotes, inquiries and orders.
- Re-run the production build once the admin pages build (currently blocked by an admin product page).
