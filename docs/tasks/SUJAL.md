# Sujal: UI refinement of the whole system

Your part is how every screen looks and feels, on the public site and in the admin. Sushant handles the data, integrations and launch (see [SUSHANT.md](SUSHANT.md)). For who owns which files, see [../WORK_SPLIT.md](../WORK_SPLIT.md).

## Changed in your files on 28 Dec (Sushant): pull first

- **Collapsible admin sidebar** (asked for by the owner): on computers and tablets the
  sidebar shrinks to a 72 px rail of icons and back. Files: `components/admin/AdminSidebar.tsx`
  (new `SidebarToggle`), `components/admin/AdminNav.tsx`, `app/(admin)/admin/(panel)/layout.tsx`,
  and `app/(admin)/admin/layout.tsx` (a small script in `<head>` restores the choice before the
  first paint).
- New pieces you can reuse: the `sidebar-collapsed:` variant (top of `app/globals.css`, desktop
  only) and `components/admin/SidebarLabel.tsx` (an item's text, which becomes a tooltip in the
  rail). A new sidebar item needs `railItem` on it and its text in `SidebarLabel`.
- Test: `tests/e2e/admin-sidebar.spec.ts`.
- **Confirm dialogs and toasts** (asked for by the owner): deletes, removing the demo products,
  a new buyer link, and leaving or discarding unsaved prices ask in a centred dialog, the new
  `components/admin/ConfirmDialog.tsx`. `DeleteSection.tsx` uses it and now needs a `question`
  (and optional `warning`). Toasts were added in `PriceTable.tsx`, `ProductImport.tsx`,
  `NewOrderForm.tsx` and `BuyerLinkButton.tsx`. Rules: "Confirm dialogs" and "Toasts" in
  `docs/design-system/MASTER.md`. Keep the dialog's look in step with any admin restyle.
- **Payment QR password** (asked for by the owner): Save in `components/admin/PaymentQrForm.tsx`
  now opens a `ConfirmDialog` asking for the admin password; the form and the dialog are
  siblings, as the dialog has its own `<form>` (Enter confirms). `ConfirmDialog` gained
  `fields` (inputs under the text) and `initialFocus`. Test: `tests/e2e/payment-qr.spec.ts`.
- **Order alerts with the admin closed** (asked for by the owner): a new part in Settings,
  `#alerts`, listed in `SETTINGS_PARTS` (`components/admin/SettingsNav.tsx`) and rendered by the
  new `components/admin/PushDevices.tsx` (device list, Remove with a `ConfirmDialog`, "Send a
  test alert", the `AlertsToggle` for this device). `components/admin/AdminAlerts.tsx` now also
  subscribes the browser to push. The admin root layout links `public/admin.webmanifest` so the
  admin can be added to a phone's Home Screen. Test: `tests/e2e/order-alerts-settings.spec.ts`.

## Changed in your files on 24 Dec (Sushant, from the site review): pull first

Pull `main` before you edit these files, and keep the behaviour when you restyle:

- **Floating chat button** (`layout/ContactFab.tsx`): It fades while a control marked `data-fab-avoid` is under it. Add to cart, quantity steppers, cart remove and checkout buttons, every `SubmitButton`, and the order page's WhatsApp, invoice and copy buttons carry the mark. Keep it when restyling, and add it to any new main button that can scroll under the corner.
- **Phone menu** (`layout/SiteNav.tsx`): while it is open, the page behind it is `inert`, so Tab stays in the menu. The floating button hides with it (`inert:hidden`).
- **Cart link** (`layout/CartButton.tsx`): no `aria-label` any more. Its spoken name comes from its own text: the word "Cart" (hidden on phones, shown from `lg`), a real space, then the count with a hidden " item" ("Cart 1 item"). Keep that text and the space if you change the look.
- **Colours:** `--color-destructive` in `globals.css` is now `#b91c1c`, so error text passes 4.5:1 on the tinted alert panels. The About page's 01/02/03 numbers use `text-brass` (not `/60`) for contrast.
- **Side panels** (`<aside>`) now have names: the quote banner, the cart estimate, the checkout summary and the order page column.
- **Hero photos** (`home/HeroSlideshow.tsx`, `lib/image-loader.ts`): Wikimedia photos now load at the widths Wikimedia serves, so phones get much smaller files.
- **Checked, no change:** the header focus ring is visible. It fades in over 200 ms with the button's colour transition.

Also from the review, for you when you reach these screens:

- The "View cart" link after Add to cart is 18 px tall; make it at least 24 px (44 px is better).
- The admin invoice page has no `<main>` landmark.
- For later, no action now: the "sushant" label on the live Contact page is data (Sushant fixes it in Settings); there will be no VAT or PAN on the invoice for now; the payment QR comes later.

## Before you start

1. Pull `main` and create your branch: `git switch -c sujal origin/main`.
2. `npm install` at the repo root. Copy `apps/web/.env.example` to `apps/web/.env` and fill in `MONGODB_URI` (ask Sushant for a database of your own).
3. `npm run db:seed -w @pitl/web` for demo products, then `npm run admin:create -w @pitl/web` for an admin login.
4. Start the site: `npm run dev`. Open `/en`, `/ne` and `/admin`.
5. Read [../design-system/MASTER.md](../design-system/MASTER.md). Every colour, radius and font comes from the tokens in `apps/web/src/app/globals.css`. Don't put raw hex values in components.

The design should look minimal, calm and trustworthy for a trading business, in the spirit of the AgriGo theme the client liked, but not a copy of it.

## Public site

Refine every page in English and Nepali:

- [ ] **Header, footer and mobile menu:** the language switch, cart button with its count, and the floating WhatsApp button. Make sure they don't overlap content on small phones.
- [ ] **Home:** hero, categories, why choose us and registration trust signals, calls to quote and contact.
- [ ] **Products:**
  - The list, category and product detail pages.
  - Cards, a consistent image ratio, prices, "price on request", pagination and empty states.
  - The photo gallery on product detail.
- [ ] **Cart and checkout:**
  - Quantity stepper and totals.
  - The checkout form, including the country field and international fields.
  - Clear errors next to each field.
- [ ] **Order page:**
  - Payment QR, the steps to pay, the payment ID form and status.
  - This is what a buyer looks at after ordering, so it must be easy to follow.
- [ ] **Invoice:** the screen view and the printed A4 page (`components/invoice/`).
- [ ] **Quote, contact and import-export forms:** layout, required-field marks, errors, success messages.
- [ ] **About, delivery and legal pages:** readable long text (line length, headings, spacing).
- [ ] **New pages:**
  - `loading.tsx` skeletons for slow pages.
  - `not-found.tsx` and `error.tsx`, in both languages.

## Admin

- [ ] **Login page.**
- [ ] **Navigation and dashboard.**
- [ ] **Lists** (products, categories, quotes, enquiries, orders): tables on large screens, cards on phones, filters, pagination, empty states.
- [ ] **Detail and edit pages:** product form and photos, category form, order actions, quote and enquiry status, settings and the payment QR upload, bulk import.
- [ ] **Status badges and buttons:** the same look on every page.

## Quality bar for every screen

- [ ] Check widths 360, 768, 1024 and 1440 px, with no sideways scrolling.
- [ ] Check English and Nepali, because Nepali text is longer and needs line height for Devanagari.
- [ ] Buttons and links are at least 44 px to tap. Focus rings are visible. Text contrast is at least 4.5:1.
- [ ] Every image has alt text and a reserved size, so the layout doesn't jump.
- [ ] Animations are short and respect "reduce motion".
- [ ] Lighthouse: Accessibility and Best Practices at 90 or above on home, product, checkout and order.
- [ ] Add before and after screenshots to each pull request.
- [ ] Before each pull request, run `npm test` and `npm run test:e2e` from the repo root. The browser tests find buttons by their text from the dictionaries and form fields by their `name`, so you can restyle and reword freely; if you rename a field or remove a button, tell Sushant so the test is updated with it.

## How to work without blocking Sushant

- Change markup and styling. Don't change how data is loaded or saved (`actions/`, `lib/`, `models/`).
- If a screen needs data it doesn't have yet, tell Sushant. He adds it on his side, and you style it.
- In `page.tsx` and `layout.tsx` files, change the JSX only. Leave `generateMetadata` and the data-loading lines at the top to Sushant.
- Page text lives in `apps/web/src/i18n/dictionaries/en.json` and `ne.json`. You may reword text, but change only the blocks for the screen you're working on, and keep both files in step.
- Ask before adding a new npm package.
- Open small pull requests often, one area at a time (e.g. "Header and footer", "Product pages").
