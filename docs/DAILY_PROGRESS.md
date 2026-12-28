# Daily Progress — Pawan International Trade and Logistics Website

Work performed each day. Newest day first.

---

## 2026-12-28 (Mon)

### Code: Order alerts reach the owner's phone with the admin closed (FR-10)
- A new website order, or a payment a buyer reports, now shows as a
  notification on every phone or computer where Order alerts are switched
  on, even when no admin page is open (web push). Until now alerts came only
  while the admin was open in a tab.
- Switching Order alerts on (Orders page, or Settings) registers that
  device; switching off removes it. The alert is queued in the same step
  that saves the order, sent first, and retried if no device got it; one
  more than 6 hours late is dropped
- A device whose browser was reset or blocked notifications is removed on
  the next alert. Only the known push services (Google, Microsoft, Mozilla,
  Apple) are accepted as device addresses.
- An open admin tab no longer shows a second copy of an alert the device
  already got
- New Settings → Order alerts: the devices with when each was added and
  last got an alert, Remove (asks first), "Send a test alert", the switch
  for this device, and how to set it up on an iPhone (Add to Home Screen,
  iOS 16.4 or later). The admin can now be added to a phone's Home Screen.
- `npm run push:keys` makes the key pair and adds it to an env file without
  printing the private one; `env:check` needs the keys at launch
- Unit tests against an in-memory database with the push services faked;
  a browser test for the Settings part; the browser tests keep push off

### Review: Live site after the new design
- Every public page in English and Nepali, on a phone and a laptop (read
  only): no errors, no accessibility findings, search engine details
  unchanged; Import & Export and Contact now have breadcrumbs
- Pages are lighter (home 1.6 MB to 1.3 MB, About 943 KB to 67 KB) and load
  in 1 to 2.5 seconds on simulated 4G; category pages are slower while their
  demo photos come from Wikimedia
- Facebook link previews of product pages show no photo, because Wikimedia
  blocks Facebook's preview fetcher; this ends once real photos are on
  Cloudinary

### Code: Bigger WhatsApp links on the Contact page
- Each number's WhatsApp link has a 44 px tall tap area, with the layout
  unchanged; checked in the contact numbers browser test

### Code: Admin sidebar collapses to icons
- On computers and tablets, a button at the top of the admin sidebar
  shrinks it to a rail of icons (240 px to 72 px) and opens it again
- With the sidebar shrunk, each section shows its name beside the icon on
  hover or keyboard focus, keeps it for screen readers, and the orders
  count sits on the icon; the search box becomes a search button
- The choice is remembered in the browser and applied before the page is
  drawn, so the sidebar doesn't open and then close on each page; phones
  keep their top bar
- Browser test for collapsing, the tooltips, a reload and phones

### Code: Browser tests on GitHub run against a production build
- The browser tests failed on GitHub on about every other merge: the test
  server builds each page on its first visit and, on GitHub's 2-core
  machine, sometimes took 30 to 40 seconds to answer, so long tests ran out
  of time
- GitHub now builds the site first and tests the build, the same kind of
  server as the live site; a full run takes about 3 minutes instead of 10,
  with all 33 tests passing
- Runs on our own machines keep the quicker dev server; `E2E_BUILD=1` tests
  a build there too

### Fix: Admin sign-in page serves one form
- While the page loaded, a placeholder copy of the form was swapped for the
  real one, so anything typed in that moment was lost and the page briefly
  had two email fields; it now has one form from the start
- Returning to the admin page that was asked for, and sending a signed-in
  owner on to the dashboard, still work; a new browser test covers all three

### Code: Order alerts switch on the Orders page
- The switch for browser notifications of new orders and payments moved
  from the bottom of the admin sidebar to the Orders page header, next to
  "Add WhatsApp order"; computers and tablets only, as before
- Alerts still arrive on every admin page; only the switch moved

### Code: Admin asks in a dialog, and confirms with a toast
- Deleting an enquiry, product or category, and removing the demo
  products, now ask in a dialog in the middle of the screen that names the
  item ("Delete “Basmati Rice”?"), instead of a second button in place;
  focus starts on "Keep it" and Escape backs out
- The same dialog asks before a new buyer link replaces the old one, and
  before leaving or discarding unsaved prices (it was the browser's own
  pop-up); a filter change the owner backs out of is undone in the form
- Toasts now confirm bulk price saves, imports (with a "See products"
  button), new WhatsApp orders and a new buyer link; rows that weren't
  saved and file errors stay on the page
- The price table's save bar lines up with the sidebar when it is shrunk
  to icons
- Browser tests answer the dialogs, check one is centred on a laptop and a
  phone, and check the toasts

### Code: Shorter pages in the admin lists
- Orders, Enquiries and Products show 30 rows a page on computers and
  tablets and 15 on phones, where each row is a card (was 50 everywhere)
- The phone size comes from the browser's device type; a new browser test
  checks both sizes on all three lists

### Code: Visit counts with Vercel Web Analytics
- The public site counts page views with Vercel Web Analytics: no cookies,
  each visitor a code that is deleted after 24 hours; the admin isn't
  counted
- Before a view is sent, its address is cleaned: an order link loses its
  number and its key (`?t=`), and only search, page, contact and campaign
  details are kept; checked in a browser and with unit tests
- Loaded on the live site only, so previews and local runs aren't counted;
  it starts once Analytics is switched on in Vercel's dashboard
- The privacy page has a "Page visit counts" section in both languages
- Counting actions such as orders placed needs Vercel Pro; the Hobby plan
  counts page views (50,000 a month, one month of history)

### Code: Payment QR asks for the password again
- Saving the payment QR or the account details under it (Admin → Settings →
  Payment QR) asks for the admin password in a dialog first; replacing and
  removing the QR both need it. The server checks it on every save.
- Wrong passwords count towards the same lockout as sign-in: five within
  15 minutes and both stop working for that email. The right password
  clears the count. A mistake in the form itself is reported first and
  costs no try.
- Sign-in and this check share one place for the lockout rules
  (`lib/auth/attempts.ts`)
- The confirm dialog can now hold a field (focused first, Enter confirms)
- Unit tests against an in-memory database; a browser test for the dialog
  (empty, wrong, right password, cancel, removing the QR)
- The numbers and social links browser tests open their part of Settings
  directly, as phones now show one part at a time

## 2026-12-24 (Thu)

### Review: Whole site, as a buyer and as the owner
- Every public page of the live site, in English and Nepali, on a phone and
  a laptop: automated accessibility checks, keyboard use, load speed on
  simulated 4G, page weight and response headers (read only)
- A full walkthrough on a throwaway test database: a Nepal order with
  payment, a Nepali pickup order, an India order with freight confirmed by
  the owner, a contact message, then the owner confirming, recording the
  payment and issuing the invoice, on a phone and a laptop
- Findings ranked must fix / should fix / nice to have; left for later by
  decision: no VAT or PAN on the invoice for now, the payment QR when the
  client sends it, and the "sushant" label on a live contact number

### Code: Fixes from the review
- Error text darker red, and the About page's step numbers in full brass,
  so both pass the contrast minimum
- Demo photos from Wikimedia load at the sizes Wikimedia offers, so phones
  get a small copy instead of the 1,920 px original
- The floating contact button fades while Add to cart, a quantity stepper,
  a checkout, order or payment button is under it, and comes back once it
  has passed; it still works from the keyboard
- With the phone menu open, the page behind it can't be reached with Tab or
  by screen readers; Escape closes it and returns to the Menu button
- Products have a Nepali unit (admin form and `unit_ne` import column); the
  Nepali site shows it, e.g. "२५ केजी बोरा", and demo products have one
- Admin Orders on a phone scrolls the chosen tab into view; the line above
  the tabs now reads "Nothing needs your action right now"
- Screen readers: the cart link's name matches what is on screen ("Cart
  1 item"), side panels and admin search forms have names
- Every page now tells browsers not to show it inside another site, not to
  guess file types, and to pass only the site name in links to other sites
- Browser test for these on a phone; unit tests for Nepali units in
  quantities and in the import

### Code: Leftover quote wording removed
- The old quote form's wording and the unused home-page quote lines are
  gone from both language files; "Request a quote" buttons stay and open
  the contact form
- Admin text no longer mentions quotes: the Settings note on WhatsApp
  buttons, the product delete warning
- Asking for a price on the Nepali site names the product with its Nepali
  unit, with a browser test

### Code: Quick price table in the admin
- New Prices tab beside Products and Categories: every product's price,
  minimum order and stock in one table, grouped by category in shop order,
  with search and a category filter
- Changes are made in place and saved together; changed rows are marked
  with what they were, each has its own Undo, and Enter moves down a row
- A price that more than doubles or halves is flagged to check (a slipped
  zero), and mistakes are marked and must be fixed before saving
- One save writes the products, a price-history entry for each new price
  and an audit entry; the website shows the new prices straight away
- A row someone else changed meanwhile (product page, import, another
  table) is not overwritten: it comes back with its latest values
- Leaving the page with unsaved changes asks first
- The save bar stays at the bottom of the screen; a message appearing in a
  row never moves the rows below while staff click
- Unit tests for the rules; browser test for saving, history, the shop
  price, the leave warning and the overwrite guard

### Code: New-order alerts in the admin
- The Orders menu item shows how many orders need action (totals to confirm
  and payments to verify), and the browser tab title starts with the same
  count, e.g. "(2) Orders | Admin"
- "Order alerts" switch in the admin sidebar: once on, each new website
  order and each payment a buyer reports shows as a browser notification
  (order number, buyer, total, transaction ID); clicking it opens the order
- More than three at once (say, after a laptop wakes) become one summary
- The admin checks every 30 seconds and on every page change; alerts only
  arrive while an admin tab is open
- Orders staff type in from WhatsApp don't notify; a payment reported again
  after "payment not found" does
- The switch is per browser and off until staff turn it on; on phones the
  Orders badge does the job, as phones pause background tabs
- Unit tests for the alert wording; browser test from new orders and a
  reported payment through to the badge, title and notifications

### Code: Quote requests section removed from the admin
- Price requests have come in through the contact form ("Buying products")
  since the forms were merged, so the admin Quotes list, its menu item, its
  dashboard count and its search results were always empty; all removed
- The quote request model, its owner email and its sheet row went with it
  (the shared database held no quote requests and no pending jobs)
- Old /admin/quotes links now open Enquiries
- Admin search lists "price request" and "quote" under Enquiries

### Design: Home cover
- The home page opens on a full-width photo cover with the headline, the two
  buttons and the buyer facts centred over it, on phones as well
- Four photos of the Terai and its trade change every few seconds: Terai
  farmland in Kapilvastu, paddy planting, carrying sacks across the fields, and
  goods trucks; each shows its caption and photo credit, and the paddy and
  truck captions open Grocery & Grains and Delivery & Pickup
- Progress bars to pick a photo and a pause button; nothing moves on its own
  for visitors who turn motion off
- Photos load one ahead of the one on screen, and phones get a smaller copy
- Demo photos from Wikimedia Commons, to be replaced with the firm's own

### Review: PRD check
- Every PRD requirement compared with the code; results in docs/PRD_CHECK.md
- Order Status lookup page (order no. + mobile) dropped by decision: buyers
  use their private order link, and staff send a new one if it is lost

### Code: Emails held back while email is not set up
- No email is queued unless the email settings are all in place, so nothing
  piles up waiting to send
- One stale owner alert left in the live queue was removed

### Code: Details for search engines (structured data)
- Home page: the business (name in English and Nepali, logo, registered
  address), with the phone numbers and social pages from Admin → Settings
- Product pages: products ready to order, with the NPR price per unit,
  minimum order and stock status
- Breadcrumbs on the About, Products, category and product pages

## 2026-12-23 (Wed)

### Code: Social links set in the admin
- Admin → Settings takes Facebook, Instagram, Threads, TikTok and YouTube
  links; the footer and contact page show only the ones that are set

### Code: Phone numbers typed in Nepali digits
- Mobile numbers written with Nepali digits (९८…) are accepted in every
  form and stored with Latin digits

### Design: Language switcher
- Redesigned as "English | नेपाली" in the header

### Code: WhatsApp orders entered by staff (FR-04)
- Admin → Orders → "Add WhatsApp order": buyer (name, mobile, country,
  email, language), items from the catalogue or typed in by hand, agreed
  prices, delivery or pickup, delivery/freight charge, preferred date, notes
- Checked with the same buyer rules as website checkout (shared code), on
  the page and again on the server
- The order gets an order number, a sheet row and the buyer's order page;
  in Nepal it waits for payment by QR, abroad it waits for freight unless a
  charge was already agreed
- After saving, the buyer's link is shown once, with Copy and "Send to buyer
  on WhatsApp" (a message in the buyer's language with the total and link)
- Order page shows "WhatsApp order, entered" and who entered it; the sheet's
  Notes column says so too
- "New link for the buyer" on any open order: makes a fresh link when the
  buyer lost theirs (only a hash is stored); the old link stops working
- Tests: unit tests for the order rules and link message; browser tests for
  a Nepal order through payment and invoice, a replaced link, and an order
  from India waiting for freight

### Code: Expired payment notice (FR-14)
- Past the payment deadline the buyer's order page withdraws the QR and says
  the time to pay has passed, with the deadline and a WhatsApp button whose
  message asks whether they can still pay; status reads "Payment time passed"
- A buyer who paid just in time can still send the transaction ID
- Before the deadline the page shows the exact time ("Please pay by 24 Dec
  2026, 14:58") instead of "within 24 hours"
- Admin: an overdue order gets "Give 24 more hours to pay", which brings the
  QR back and is logged in the order's activity
- One payment-window helper now sets and checks the deadline for checkout,
  the admin and both order pages
- Unit tests for the deadline rules; browser test for the notice in English
  and Nepali and for the admin giving more time

### Code: Preferred date and terms at checkout (FR-13)
- Optional preferred delivery or pickup date: today in Nepal up to a year
  ahead, checked in the form and again on the server; stored as a calendar
  day so it never shifts with time zones
- Shown on the buyer's order page, the admin order page, the owner's new-order
  email and the sheet's Notes column (the sheet's columns stay as the PRD lists)
- The "prices are estimates" box is now the terms box, linking to the terms and
  refund policy in a new tab; the admin order page shows what the buyer agreed to
- Shared calendar-day helper, also used by the order list date filter
- Unit tests for the date rules (incl. the Nepal midnight boundary); browser
  test for a refused past date, the unticked terms box and the date reaching
  the buyer and the owner

### Code: Buyer emails (FR-10)
- Three new emails to buyers who gave an address, in their language:
  invoice ready when payment is confirmed, payment not found (with the
  reason) and total confirmed for foreign orders (with the pay link)
- Each is queued in the same transaction as the status change and sent by
  the outbox; it is skipped if the order moved on before sending
- Orders now keep an encrypted copy of the private link (OUTBOX_SECRET), so
  later emails can include it; older orders get the email without the button
- Unit tests for all three emails; checkout browser test checks the invoice
  email is queued

### Code: Fixes from the live-site test
- **Checkout with items that can't be ordered** (e.g. a Nepal-only product with India chosen): **Place order** used to do nothing when pressed. It now announces "Some items can't be ordered as they are…" to screen readers, links that message to the button, and moves focus to the first item's remove button.
- **Buyer's order page after payment:** delivery said "To be confirmed" while the invoice said 0.00. Once an invoice exists, the page shows the same delivery figure as the invoice, and the total is labelled as confirmed.
- **Quantities:** "Minimum order: 5 × kg" now reads "5 kg". The "×" form stays only for pack units such as "2 × 25 kg bag". One shared rule now covers product cards, the product page, checkout, the order page, the WhatsApp text and emails.
- Unit tests for the quantity wording in English and Nepali. Browser tests check the blocked-checkout message and focus, and that a paid order page no longer says "To be confirmed". Undoing either fix makes its test fail.

### Code: Admin list filters apply as soon as an option is picked
- On **Products** (category, status), **Orders** (country, payment method) and **Enquiries** (type), picking an option now updates the list straight away; before, nothing happened until **Filter** or **Apply** was pressed. The other filters and the search text are kept, and the list goes back to page 1.
- The page updates in place without a full reload. With JavaScript off, the button still submits the form as before.
- **Clear filters** and the tabs now always show the current values in the dropdowns.
- The order dates still apply with **Apply**, since a date changes on every keystroke while it's being typed.
- Browser tests: picking a category narrows 15 demo products to 4, then a status narrows further while keeping the category, and Clear filters brings back all 15 with empty dropdowns. Picking a payment method on Orders keeps the current tab.

### Design: Responsive layout, new hero, globals.css as the source of truth
- **Width:** pages now use the screen. Full width with 16px sides on phones, 24px on tablets, 32px from laptop, up to 1440px (was a fixed 1280px with wide empty sides).
- **Header at laptop width (1024px):** the category button, page links and "pay by QR" note no longer wrap onto two lines. The note shows from 1280px, "Request a Quote" from 1280px, and the cart label from 1024px, so the search box isn't squeezed on tablets.
- **Hero:** a full-width banner with the headline sized per screen (30 / 40 / 52px). The side cards (bulk quote, talk to us) sit beside it on laptops, in a row under it on tablets, and are hidden on phones. On phones the banner is compact, with a darker overlay for legibility, the two buttons side by side and the selling points hidden. The extra category list in the hero is gone; the header's "All categories" menu covers it.
- **Category icons** fill one even row on laptops whatever the number of categories, and scroll sideways on smaller screens.
- **Product and category pages:** the sidebar is narrower on laptops and wider on large screens; product grids show 4 columns from 1280px.
- **globals.css** now defines the shared building blocks once (page container, section spacing, card, hover lift, heading sizes, eyebrow, icon well, buttons, chips, form field, sideways-scrolling row), and the public pages use them instead of repeating class lists. Phone padding on every page is tighter.
- **Search suggestions:** the header search and the products page search suggest searches, categories and products as you type. The component and endpoint came from the search work; this wires them into the public UI with English and Nepali labels.
- Checked home, products, category, product, contact, cart and about at 390, 768, 1024 and 1440px, and home at 1280px, in English and Nepali: no sideways scrolling.
- Typecheck, lint and all 140 unit tests pass, and all 11 browser tests have passed. Two browser tests clicked too early while the test server was compiling a page for the first time. The add-to-cart helper now clicks again only if "Added" never appeared, and the invoice checks wait for the invoice page to open; before, they could pass on the order page, which shows the same numbers.

### Design: Public site restyled after the Framo "Megastore" layout
- Chose **Framo** (ThemeForest, Tailwind CSS 4) as the design reference, and its **Megastore** demo as the closest fit: a store organised by department suits a firm that sells groceries, building materials, electronics, textiles and more. Used for the look only; no template code or images copied.
- **Header:** dark info bar (location, phone once set, language); logo with a large search bar, "Request a Quote" and a cart button with the item count; an **All categories** menu and the page links on desktop. Phones get the search under the header and the categories inside the menu.
- **Home:** category sidebar, main banner and two side cards (bulk quote, talk to us); round category icons; "Ready to order" products (now shown even before photos are uploaded); category cards listing their first products; "How ordering online works"; an import & export panel with the four-step trade process.
- **Products and category pages:** category sidebar on desktop (current one marked, product counts, quote prompt), chips on phones.
- **Everywhere:** Plus Jakarta Sans replaces the serif headings (Nepali still uses Mukta); light grey page with white rounded cards; pill buttons, inputs and quantity stepper; footer opens with the four "why buy from us" points.
- Removed the hero slideshow components that the new home page no longer uses.
- Checked at 390px and 1440px in English and Nepali (home, products, category, product, cart, checkout, quote, contact, about, menus); no sideways scrolling.
- Typecheck, lint, 123 unit tests and all 11 browser tests pass. One browser-test run failed once while the test server compiled for the first time (a click before the page was ready) and passed on the re-run.

### Code: Order list filters (FR-16, FR-19)
- **Admin → Orders** can now be filtered by **country** (Nepal, outside Nepal, or one country that has orders), **date placed** (from / to) and **payment method** (QR or cash).
- Dates are whole days in Nepal time: "to 31 Mar" includes an order placed at 23:45 on 31 March and leaves out one at 00:05 on 1 April. Dates entered the wrong way round are swapped; anything invalid in the address is ignored.
- The tab counts follow the filters, and the filters stay on when changing tab, paging or searching. A line above the list says what is filtered, e.g. "1 order: Nepal · placed 1 Mar 2025 to 31 Mar 2025 · paid in cash", with **Clear filters**.
- On phones the two dropdowns share a row and the dates sit under their labels.
- Unit tests for the filter rules (11) and a browser test with orders on both sides of the Nepal midnight boundary. Breaking the Nepal time offset, or dropping the filters from the tab links, makes the tests fail as they should.

### Code: WhatsApp updates to buyers (FR-15)
- The order page in the admin now has one WhatsApp button that fits where the order is: **payment request**, **payment not found** (with the reason given), **payment confirmed** (with the invoice number, and whether delivery or pickup comes next), **dispatched**, **ready for pickup**, **cancelled** and **refunded** (with the reason, if one was given).
- The message is written in the language the buyer ordered in (English or Nepali). Pressing the button opens WhatsApp with the text filled in, to send from the business phone; nothing is sent automatically.
- No button while the total is still being confirmed, while a payment ID is being checked, or once the order is completed.
- The pickup message doesn't name a place, since the pickup location isn't confirmed yet; it asks the buyer to reply to arrange the place and time.
- Unit tests for which message fits each status and for the wording in both languages; browser tests that take an order from payment to pickup, and cancel a Nepali order. Making the page always send the payment request makes both browser tests fail, as it should.
- The checkout browser test no longer assumes it issues the very first invoice; it checks that the buyer sees the same invoice number as the admin.

---

## 2026-12-22 (Tue)

### Code: Correct an order before payment (FR-16, FR-18)
- On an order that isn't paid yet (including one where the buyer has sent a payment ID), the admin clicks **Correct items** to change a quantity or price per unit, or remove an item, e.g. a discount agreed on WhatsApp or goods out of stock.
- The new subtotal and total show as you type, with each old value under its field. A reason is required, and an order must keep at least one item (to drop everything, cancel it).
- If the buyer has already sent a payment ID, the form warns to check that the amount paid matches the new total before confirming.
- The server recalculates every line (same rounding as checkout), keeps each line's product link, adds the delivery/freight charge, and refuses the change if someone else changed the order meanwhile. The order's history shows what changed (e.g. "quantity 1 → 2, price NPR 3,200 → NPR 3,000; removed LED Bulb") with the reason, and the sheet row is updated.
- The buyer's order page shows the new total. The invoice is issued from the corrected lines when the payment is confirmed. Confirming a payment now also checks the total hasn't changed since the page was loaded, so an invoice can't carry an old total.
- Once paid, the order can no longer be corrected.
- Tests: 16 unit tests (recalculation, rounding, removals, refusals, rupee amounts); one browser test from order to invoice. Breaking the total on purpose makes it fail.

### Code: Checkout uses the server's cart rules
- The checkout page now uses the same rules and rounding as the server instead of its own copy. It also catches an item below its minimum order quantity straight away, instead of only after the server refuses the order.

### Code: Phone and WhatsApp numbers in the admin
- The business numbers are now entered in **Admin → Settings → Phone and WhatsApp numbers** instead of a server variable, so a new number needs no redeploy. Saving updates every page at once.
- Up to 5 numbers, each with an optional label in English and Nepali (e.g. "India orders"), and ticks for WhatsApp and calls.
- One number is the **main** one and must have WhatsApp: the floating button and the product, quote and order messages all open a chat with it, so orders and payment messages arrive in one place.
- The contact page lists every number with its label; with several numbers each WhatsApp number gets its own chat link. Call buttons and the invoice use the first number that takes calls.
- Numbers are accepted as people write them (`+977 981-2345678`, `00977…`) but must include the country code: a 10-digit 98… number could be Nepali or Indian, so it isn't guessed. The same number twice is refused.
- Every save is recorded in the audit log. `NEXT_PUBLIC_WHATSAPP_NUMBER` is removed from `.env.example` and the environment check.
- Tests: 14 new unit tests (number formats, main-number rules, duplicates, the 5-number limit, malformed stored data). Checked in a browser on the local test database: error and focus for a number without a country code, a main number without WhatsApp refused, the main number moved to the top after saving, the floating button, contact page (English and Nepali labels), product and quote links.
- Browser test (phone-sized screen): a number without a country code is refused with the cursor on it, a main number without WhatsApp and a repeated number are refused, the main number is saved first, the floating button (English and Nepali) and the contact page use the saved numbers, and removing them all brings back the contact-page fallback. A deliberate bug in the main-number order makes it fail. It runs on the development server, which doesn't keep the cache, so clearing the cache on save is checked on the live site instead.

### Code: Search engine basics
- `robots.txt`: admin, API, cart, checkout and buyers' private order links are kept out of search engines.
- `sitemap.xml`: every public page, category and published product in English and Nepali, each listing its other-language version. It refreshes when the catalog changes.
- Every public page now has its own canonical URL and English/Nepali alternates (`hreflang`). Before, every page pointed search engines at the home page.
- Share previews (WhatsApp, Facebook): page title, description and image in the page's language. A product with a photo shares its photo; other pages share a card for the site in English or Nepali.
- The cards are drawn by a real browser (`npm run og:cards -w @pitl/web`): Next's image renderer broke Nepali conjunct letters. Run it again after changing the home page wording.
- Live URLs need `NEXT_PUBLIC_SITE_URL` set to the real domain before launch.

### Code: Email alerts and order confirmations (FR-10, Resend)
- The owner gets an email for each new order (with items, total and delivery details), each payment sent for checking (with the transaction ID), each quote request and each enquiry. "Reply" goes to the customer when they gave an email.
- A buyer who gives an email gets an order confirmation in their language with the items, total, next step and their private order link.
- Emails are queued in the same database save as the order or form, sent right after the response, and retried later if Resend can't be reached. Each email is sent at most once, even if a retry happens.
- The buyer's private link waits encrypted in the queue and is deleted once the email is sent.
- Needs in `.env`: `RESEND_API_KEY`, `EMAIL_FROM` (on a domain verified in Resend), `OWNER_EMAIL`, `OUTBOX_SECRET`. Until then, emails wait and go out once the keys are set.
- Tested against the local test database: checkout with an email and a payment ID, a quote request and an enquiry queued the right five emails; Resend's real API was reached (fake key rejected, emails kept for retry); with sending simulated, all five went out with the right recipient, subject and links, and the buyer's link was removed afterwards.

### Planning: work split
- Remaining work split between two developers by layer: Sujal refines the UI of every public and admin screen; Sushant handles data, integrations and launch. File ownership and rules for shared files are in `docs/WORK_SPLIT.md`, task lists in `docs/tasks/`.

### Code: Launch preparation
- `apps/web/vercel.json`: install from the repo root with `npm ci`, run in Mumbai (`bom1`, closest to Nepal), and call `/api/cron/outbox` every 15 minutes to retry emails and sheet rows.
- `npm run env:check -w @pitl/web`: checks every environment variable is set and well-formed (Mongo URL, https site URL, Resend key, email addresses, WhatsApp digits, secret length, Google key) without printing any value. `--launch` makes launch items required and flags a local database, a test domain and admin passwords left on the host. Tested against the local `.env` and a file of deliberately wrong values.
- `docs/DEPLOY.md`: step-by-step launch checklist: accounts and plans (Vercel Pro is needed for a business site and for the 15-minute schedule), Atlas in Mumbai, Cloudinary, Google, Resend domain, secrets, Vercel settings, domain, a live test list, and rollback.
- Admin dashboard now also warns when emails aren't set up or keep failing (it only covered the Google Sheet before); "Try again" retries both.

### Testing on Atlas and Cloudinary
- Connected to MongoDB Atlas (Mumbai); transactions work. The connection string had no database name and was writing to `test`; set it to `pitl`.
- Loaded the demo catalogue and tested on the real cluster and Cloudinary: admin login, product photo upload (shown on product, category and share preview, served as resized WebP), payment QR, a Nepal order with payment ID and verification giving invoice `INV-…-00001`, an order from India (a product not open for export correctly refused first), a quote and an enquiry, each queuing its sheet row and owner email.
- Test records were removed afterwards and the counters reset, so real numbering starts at 00001; the demo catalogue stays for client demos.

### Code: Automated tests
- Checkout's cart checks and pricing moved into `lib/checkout-lines.ts` (no database needed), used by the checkout action.
- Unit tests (Vitest, 53 tests, `npm test`): line problems (unavailable, not for export, below minimum), pricing in paisa with rounding, checkout form rules for Nepal and abroad, reference numbers in Nepal time, no duplicate numbers under 25 parallel requests, an aborted invoice giving its number back (on a throwaway MongoDB replica set), CSV parsing and the formula guard, the encrypted order link, NPR/Nepali number formatting, slugs, and the env check never printing values. Checked that the tests fail when the export rule or the transaction is broken on purpose.
- Browser tests (Playwright, `npm run test:e2e`): a Nepal order in English through payment ID, admin verification and the buyer's invoice; an India order in Nepali refusing a Nepal-only product; and an India order waiting for freight confirmation. They run on a throwaway database with email, Sheets and Cloudinary off, in their own build folder, and read button labels from the dictionaries.

### Code: Checks on GitHub
- GitHub Actions workflow: on every pull request into `main` (and push to `main`), one job runs typecheck, lint and the unit tests, another runs the browser tests in Chromium. No real keys are used; failure screenshots and traces are kept for 7 days.

### Code: Admin scrollbar
- The window scrollbar is hidden in the admin panel (pages still scroll by wheel, touchpad and keyboard); the public site keeps it.

### Code: Category management
- Admin "Categories" screen: add, edit and delete categories with English and Nepali names, URL name (suggested from the English name), icon, display order, "quote only" (no cart) and visible/hidden.
- A URL name already in use is refused next to the field. A category that still has products can't be deleted; the page says how many products to move first.
- Saving refreshes the public site: a hidden category disappears from the menu and home page, and a new icon shows on the home page.
- List shows as a table on wide screens and as cards below 1024 px, so it never overflows beside the sidebar.

### Code: Bulk product import and export (CSV)
- Admin → Products → Import / export: download all products (or an empty template) as a CSV that opens in Excel, edit it, upload it back.
- Columns: URL name, English and Nepali names, category, unit, price, minimum order, descriptions, in stock, quote only, export, status, display order. Rows are matched to products by URL name; a column left out of the file is not touched.
- Upload shows a check first: how many products are new, changed or unchanged, each change as old → new, and every problem with its row number. Nothing is saved until the file has no problems, then all rows are saved together or none are.
- New products start as drafts. Price changes are kept in each product's price history, and the import is recorded in the audit log.
- Excel files saved with commas, semicolons or tabs all work. Cells starting with `=`, `+`, `-` or `@` are written so Excel can't run them as formulas. Up to 2 MB or 3,000 rows per file.

### Code: Delete products and demo products
- Delete product, from the bottom of the product page, with a second "Yes, delete it" step. Its price history and photos go with it, and the deletion is recorded in the audit log. Past orders and quotes keep the item, without a link to the deleted product.
- "Remove demo products" on the import page deletes only the 15 demo products, and disappears once they're gone. Kept for now: the demo products stay until the client's real list is imported.
- Product forms on phones: wider fields, and the URL name field no longer capitalises or autocorrects.

### Setup: Atlas data and admin account
- `npm run db:seed -- --categories-only` adds only the 8 categories. Seeding never overwrites a category that already exists, and now saves category icons.
- Minimum admin password lowered to 8 characters (sign-in still locks for 15 minutes after 5 wrong passwords). Admin account created on Atlas.

### Code: Tests for the catalogue admin
- Unit tests on a throwaway database (9): category rules, product delete with its price history, demo removal leaving other products alone, and import saving all rows or none. Checked that the import test fails when its all-or-nothing rule is removed on purpose.
- Browser tests at phone size (3): add, rename, duplicate and delete a category; add and delete a product; an import with errors, then a correct one.
- Totals: 62 unit tests and 6 browser tests pass; typecheck and lint pass.

### Deployment: Vercel
- Site live at `https://trade-lilac-ten.vercel.app` on the Hobby plan, built from `main`, running in Mumbai (`bom1`).
- Settings: root directory `apps/web`; production variables for Atlas, Cloudinary, the site address and the two secrets.
- Hobby only allows a once-a-day schedule, so the retry for failed emails and sheet rows runs daily at 03:00 UTC (new ones still send at once). Set it back to every 15 minutes on the Pro plan.
- Fixed while deploying:
  - The first build failed with "output directory not found": the root directory was the repo root instead of `apps/web`.
  - Robots, sitemap, canonical links and share previews pointed to `localhost:3000`: the site address wasn't in the production build until it was set for Production and redeployed.
- Checked on the live site: both languages, products, categories, quote, cart, checkout, admin redirect, robots and sitemap with the live address, the scheduled job refusing calls without its secret, and a missing product showing "not found" with `noindex`.
- Full test at phone size: Nepal order → payment ID → admin sign-in → "Payment received" → invoice issued → buyer sees the invoice link. Emails and sheet rows queued without errors. Test records were deleted and the counters reset; the database is back to 8 categories, 15 demo products and the admin account.
- Team decision: both developers and the live site use the same Atlas database `pitl`. Test records are marked "TEST" and removed after each test, and the database gets one clean-up pass before the client goes live.

### Still open
- Phone and WhatsApp numbers, payment QR and bank details (Admin → Settings).
- Real product list (import, then remove the demo products), business details, terms, PAN and the invoice format.
- Google Sheet: service account and spreadsheet, then the three `GOOGLE_*` variables.
- Domain, then Resend email and the final site address.
- Vercel Pro before launch, with the retry schedule back to every 15 minutes.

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

### Code: Import & Export, About, Delivery, Privacy and Terms pages
- Every page that was a "coming soon" placeholder now has real content; the placeholder component is removed.
- **Import & Export (FR-07):** what the firm handles (import, export, wholesale supply); goods traded, taken from the list on the firm registration certificate; a note that goods needing a licence are traded only once it is obtained (a certificate condition); 3-step process; trade inquiry form.
  - Trade inquiry: goods, quantity, from, to, details, name, optional company name, phone, optional email. Saved as a TRADE inquiry (`INQ-…`) with the goods and route kept together.
  - Phone accepts a Nepal mobile or any international number starting with `+` and a country code, for partners in India and overseas. A number without `+` that is not a Nepal mobile is rejected with a clear message.
  - No licences or countries served are claimed (PRD: only if the client supplies them).
- **About (FR-08):** short description and a registration table taken from the certificate: firm name, type, proprietor, registered address, registering office, registration number and date (2083-08-15 BS), purpose. The PAN stays hidden behind a setting until publishing it is approved. Capital and the citizenship number are not shown.
- **Footer:** registration number shown (the certificate requires it on signage); links to About, Products, Import & Export, Delivery & Pickup, Contact, Privacy, Terms. **Header:** About added.
- **Delivery & Pickup (FR-05):** explains that delivery or pickup is confirmed per order; no areas, charges or timings stated, since the PRD says none may be invented until the client supplies them.
- **Privacy:** describes what the site actually collects (form fields, cart kept in the browser for 7 days, Google Map on the contact page), why, and how to ask for changes. **Terms:** states that sale, cancellation and refund terms are being finalised and are confirmed per order until published.
- Legal pages changed from one dynamic route to two static pages; the dynamic one failed Next 16's "URL data outside Suspense" check when opened from a link.
- Tested in a browser against a local test database: all pages in English and Nepali, empty trade form (errors and focus), Indian number without `+` rejected, saved records checked (`INQ-2026-12-00003` with company name and route, `INQ-2026-12-00004` with `+91` number), footer links to the legal pages. No console errors.
- Fixed while testing: the About text gave the Private Firm Registration Act year as AD; it is 2014 BS.

### PRD update (v0.7): international orders
- Buyers outside Nepal can now order (client decision): India first, every country selectable.
- New FR-19 International orders: the order is placed at estimated prices and stays "Awaiting confirmation" until the business confirms freight, export documents and the final total; payment is then requested with the same business QR. Each product has an "available for export" flag.
- FR-13 takes an international phone number and the country; FR-17 sheet gets a Country column; 3 new risks (QR acceptance abroad, export documents, exchange rate) and open questions 32–35 (EXIM code, bank QR abroad/UPI, VAT on exports, INR rate).

### Code: Checkout with international orders (FR-13, FR-14, FR-15, FR-19)
- **Checkout page** (`/checkout`, from the cart): country first (Nepal, India, then every country in the buyer's language), then contact, delivery or pickup, address, notes and two required checkboxes (WhatsApp contact, prices are estimates).
  - Nepal: 10-digit mobile, delivery or pickup, address as one line (municipality, ward, tole, district).
  - Abroad: phone with `+` and country code, delivery only, street, city, state and postal code; email recommended for the freight quote.
  - Order summary beside the form: live prices, subtotal, "delivery confirmed with you" (Nepal) or "freight quoted after you order" (abroad); approximate rupees for India (fixed rate of 1 INR = 1.6 NPR, set in one place).
  - Products not marked for export are struck through with a reason when a foreign country is chosen; the order can't be placed until they are removed or the country is changed.
  - Every error shows at once, next to its field, and focus moves to the first one.
- **Server checks when placing the order:** prices, availability, minimum quantity and the export flag are read again from the database; if a price changed since the page loaded, the buyer is told, the new total is shown and nothing they typed is lost. Spam field and a limit of 5 orders per phone per 15 minutes.
- **Order record:** number `PITL-YYYY-MM-NNNNN`, items with prices frozen at order time, country and address fields, payment by QR. Nepal orders start "Waiting for payment" with a 24-hour window; foreign orders start "Awaiting confirmation" with nothing to pay yet.
- **Private order page** (`/order/<number>?t=<key>`): no login, so each order gets a secret link (only a hash of the key is stored). Wrong or missing key shows "not found". Not indexed by search engines and the link is not sent to other sites.
  - Shows status, items, totals, delivery details and a "Send order on WhatsApp" button with the order pre-written.
  - Nepal, waiting for payment: the business QR with bank and account name (once the owner uploads it; until then "we will send the QR on WhatsApp"), amount, "write the order number in the remarks", the account name to expect, and the payment window. Then a transaction ID box; sending it moves the order to "Payment submitted" for the admin to verify.
  - Abroad: "We are checking your order" with what happens next; no QR yet.
- Products got an "available for export" setting (off by default). The admin product form has an "Available for export" checkbox ("Buyers outside Nepal can order it."); saving it refreshes the public catalog. Tested: ticking and unticking save correctly and survive a reload.
- Nepali amounts now use Devanagari digits in the browser as well: Chrome printed Latin digits for Nepali while the server printed Devanagari.
- Tested in a browser against the local test database: empty form errors; Nepal delivery order with transaction ID (`PITL-2026-12-00001`); India order with a non-export product blocked, then removed (`…-00002`, awaiting confirmation, INR shown); Nepali on a phone screen with a price changed during checkout (`…-00003`, no horizontal scroll); Nepal pickup with the WhatsApp message checked (`…-00004`); wrong and missing link keys. No console errors.
- Fixed while testing: the phone and address errors only appeared after the other fields were fixed; the remove button was read out as "Edit cart"; an extra server request after the order was placed; quantities in the WhatsApp message.

### Code: Admin login and products (FR-09)
- Admin login: email and password, scrypt hashes (Node crypto, no extra dependency), server-side sessions in MongoDB (only a SHA-256 of the token stored; 12-hour expiry; sign-out deletes it), httpOnly cookie limited to `/admin`, lockout after 5 failures in 15 minutes, same response time for unknown emails, `?next=` limited to `/admin` paths. `proxy.ts` only redirects early; every admin page and action checks the session again on the server.
- Roles: OWNER can do everything; STAFF can edit products but change prices only with the "can edit prices" permission. Enforced on the server (tested by tampering with the read-only price field in the browser).
- Products: dashboard counts that link to filtered lists; product list with search, category, status, no-price and out-of-stock filters and 50 per page; create/edit form with an error summary that takes focus; price history. Each price change is saved together with its history record in one transaction, and saving refreshes the public catalog.
- `npm run admin:create -w @pitl/web -- --email … --name … --role OWNER` creates the first owner or resets a password (and signs out that user's sessions).
- Fixed during browser testing: raw validation message on an empty category; dropdowns looked read-only; table overflow at laptop width; duplicate field ids during page transitions; database library pulled into the browser bundle; tall admin header on phones.
- Not yet: product photos (needs a storage choice), staff management screen, inquiry list in the admin.

### Code: Category pages and admin quote requests
- Category pages are paginated: 24 products per page with `?page=N`; an invalid page number shows page 1, a page past the end returns 404; previous/next links for search engines; "Page X of Y" on phones and "Showing 25–48 of 74" (Nepali digits in Nepali) on larger screens. Database index added for the listing order.
- Admin "Quote requests" screen (`/admin/quotes`): New / In progress / Handled / All tabs with live counts (New by default); search by reference, name, business or mobile (the mobile matches however it is typed, e.g. "+977 981-…"); 50 per page; the dashboard tile links here.
  - Detail page: customer details with Call / WhatsApp / Email buttons, the requested items linked to their catalogue products, and the message.
  - Status change with an optional team note, recorded in the audit log, which doubles as the activity history. If a colleague changed the status meanwhile, the save is refused and the latest status is shown instead of overwriting it.
  - Indexes on quote requests by status and date.
- Fixed: the admin session check now runs on every request (it could be frozen into a prerender), and admin pages got a loading screen so navigation works in production.

### Code: Admin enquiries (FR-06, FR-07)
- Admin "Enquiries" screen for contact and import & export inquiries: the same New / In progress / Handled / All inbox as quote requests, plus a filter by type.
- Trade enquiries show goods, quantity and route. Call and WhatsApp buttons work for international numbers (+91…, +86…).
- Quote requests and enquiries now share one status action and the same screen components.
- Dashboard has a "Waiting for a reply" group; on phones the admin menu is a row of icons.

### Code: Admin orders and payment QR setting (FR-14, FR-16, FR-19)
- **Orders list** (`/admin/orders`): tabs Needs action (foreign totals to confirm, payments to check; the default), Waiting for payment, To fulfil, Closed, All, with counts. Search by order number, name or phone (however the phone is typed). 50 per page; queues oldest first, history newest first. Shows country for foreign orders and "overdue" for Nepal orders past their payment window.
- **Order page** (`/admin/orders/<id>`): customer with Call / WhatsApp / Email, items with frozen prices, subtotal, delivery or freight, total, payment details, and an activity history (who did what, when, and why).
- **What the admin can do** — only the steps that make sense for the order's status are offered, and the server enforces the same rules:
  - Confirm the total for a foreign order: enter freight and export charges (total shown as you type). The order moves to "Waiting for payment", the payment window starts, and a "Send payment request on WhatsApp" button opens a message in the buyer's language (English or Nepali). The delivery charge for Nepal orders can be set the same way until payment.
  - Confirm payment: transaction ID (filled in from what the buyer sent) and an optional paper bill number. Also works for payments reported by phone.
  - Payment not found: the reason is shown to the buyer on their order page, and they can send the ID again.
  - Then Start preparing → Dispatched (or Ready for pickup) → Completed.
  - Cancel (with reason) before payment; mark refunded (with reason) after payment; add a note at any time.
- If someone else changed the order in the meantime, the save is refused and the page shows the latest status instead of overwriting it. Every change is saved together with its activity record.
- **Settings → Payment QR** (`/admin/settings`): upload or replace the QR image (PNG, JPG or WebP, up to 700 KB; the file is checked by its content, not its name) and the bank, account name and account number. Shown on buyers' order pages immediately; until a QR is uploaded, buyers are told it will be sent on WhatsApp. No file storage is set up yet, so the image is kept in the database.
- Buyer order page: shows "Total to pay" once the total is confirmed, the confirmed delivery/freight (including a free delivery), and the reason when a payment wasn't found.
- Tested in a browser against the local test database: India order confirmed with NPR 1,500 freight (buyer saw the QR, account details and new total); payment not found → buyer resent the ID → payment confirmed → prepared → dispatched → completed (buyer saw "Completed"); a fake image renamed to .png rejected; a cancel in one tab while a second tab saved a charge (second tab told and refreshed). Permission checks were tested too, then removed when the project moved to a single admin account.
- Fixed while testing: forms without a note field failed validation; the charge heading said "Delivery charge" for foreign orders.

### Code: Single admin account
- Admin is now a single account with no roles; any admin can change prices. `admin:create` resets or (with `--replace`) moves that one account and signs it out everywhere.

### Code: Invoice after payment (FR-18)
- Confirming a payment issues an invoice numbered `INV-YYYY-MM-NNNNN`. The payment and the invoice are saved together, so invoice numbers never skip, and an order can have only one valid invoice.
- Marking an order refunded cancels its invoice with the reason. The invoice stays on record with a "Cancelled" banner; it is never edited or deleted.
- The invoice shows the firm (English and Nepali names, address, registration number), the buyer, the payment date and transaction ID, items with quantity, rate and amount, subtotal, delivery or freight, and total. PAN/VAT details are left off until the tax-invoice format is confirmed.
- Buyers see "Invoice INV-…" with a "View invoice" button on their private order page; the invoice opens through the same private link (a wrong link shows "not found"). Admins open it from the order's Payment section. Both have "Print or save as PDF"; printing hides the site header, footer and WhatsApp button.
- Tested in a browser: payment confirmed → invoice issued and listed in the order activity → buyer and admin invoice pages (English and Nepali) → print preview → refund → invoice shown as cancelled.

### Code: Responsiveness pass
- Checked every public page (English and Nepali) and every admin page at 320, 375, 768, 1024 and 1440 px for sideways scrolling, tap targets under 44 px and text under 12 px.
- Fixed:
  - Admin order page scrolled sideways on phones; its items table now shows quantity and price under the product name on phones, with the totals below the table.
  - Invoice items table no longer needs sideways scrolling on phones.
  - Mobile menu strip: hidden desktop scrollbar (shown on Windows), fade at the edge to show there is more, 44 px tall links.
  - Footer links, breadcrumbs, "Edit cart", "Open in Google Maps", the bulk-quote links and the logo are now at least 44 px tall to tap.
  - The WhatsApp button no longer covers the copyright line at the bottom of the page.
  - Cart count badge text raised from 11 px to 12 px.
- Admin screens: products filter bar no longer overflows at tablet width; back links and 'View on website' are 44 px tall to tap; all admin pages re-measured at 320–1440 px with nothing overflowing or under 44 px.

### Code: Product photos (Cloudinary)
- Product form has a Photos section: up to 8 photos (JPG, PNG, WebP or iPhone HEIC, each under 10 MB), added by picking or dropping files, reordered with arrow buttons; the first is the cover. Save waits until uploads finish.
- Photos go from the browser straight to Cloudinary, never through the website's server; the server only signs each upload, so files can only land in the site's own folder. Large phone photos are shrunk to 2000 px on arrival.
- A photo taken off a product is deleted from Cloudinary after the save; one removed before saving is deleted at once.
- Product page shows the cover large with clickable thumbnails; product cards, the cart and the admin product list show the cover. Cloudinary crops to a square around the subject and sends the size and format each screen needs.
- Until the Cloudinary keys are set, the form says uploads aren't set up and products show their category placeholder.
- Tested in a browser with Cloudinary's public demo images: gallery, square crops at the requested size, reorder and remove saved and reloaded, the removed photo sent for deletion, too-large and non-photo files refused with a message, and a refused upload reported next to the file.

### Code: Google Sheet record (FR-17)
- Every quote request, enquiry and order is copied as a row to one Google Sheet, one tab per month named from the reference number (e.g. "2026-12 Dec"), with the PRD's 23 columns. A new tab gets a bold, frozen header row that only the website (and the file owner) can edit.
- Status changes, payment details, verifier, invoice number and bill number rewrite the same row; rows are found by reference number, so sorting the sheet by hand doesn't matter. Text is stored as text, so a name starting with "=" can't run as a formula.
- The record and its "copy to sheet" job are saved together; the row is written after the buyer's page has loaded, so nobody waits for Google. If Google is unreachable it retries (1 minute, 2, 4 … up to 6 hours apart, for about a day and a half).
- Until the Google keys are set, records wait and are copied once they are. The admin dashboard says so, and if writes keep failing it shows Google's error and a "Try again" button.
- `/api/cron/outbox` retries failed writes on a schedule; it needs `CRON_SECRET`.
- Tested against a stand-in for Google Sheets: tabs created per month, a status change updating its row (never a second row), rows sorted by hand, Google down then back, a change made while a row was being written, a tab deleted by hand, and no keys set. In the browser: a contact message and an order each queued their row, and the dashboard showed "not connected, 2 records waiting".

### Setup: environment file
- `apps/web/.env.local` is now `apps/web/.env` (still private). It holds the admin login (`ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD`), which `admin:create` uses when run without arguments.
- Admin login: a sign-in sent before the page finished loading now says "Enter your email and password." instead of "Something went wrong".

### Checks run
- `npm run typecheck` passes.
- `npm run lint` passes.
- `npm run build` passes; all pages pre-rendered for `en` and `ne`.
- `npm run build` passes after the MongoDB switch, the quote page (`/quote` partially prerendered), the admin pages, and the new content pages (all fully static).
- Removing Prisma also cleared the 3 `npm audit` warnings.
- `npm run build` passes with checkout (static) and the order page (static shell, order details loaded per request).
- Dev server: `/` redirects to `/en` or `/ne` by browser language; all pages return 200; unknown pages return 404; Nepali text renders; desktop and mobile screenshots checked.

### Issues found
- The folder name contains `&` (`Trade&Logistics-Pawan`). Windows `cmd.exe` treats `&` as a command separator, so standard npm script shims fail. Workaround: scripts in `apps/web/package.json` call Node directly. Renaming the folder (e.g. `Trade-Logistics-Pawan`) would remove the need for this.
- The design reference theme (ThemeForest "Agrigo") preview blocks automated browsers; waiting for screenshots of the parts to take ideas from.
- A nonexistent product URL shows the "not found" page with `noindex`, but returns HTTP 200 because the page streams before the check. Acceptable for now.

### Still open
- MongoDB Atlas connection string (`MONGODB_URI` in `apps/web/.env`).
- Cloudinary account keys for product photos.
- Google service account and the record spreadsheet (owned by the client's Google account), plus a scheduler for `/api/cron/outbox` once hosting is chosen.
- Business phone/WhatsApp number (needed before launch).
- Business email, office hours and exact map location for the contact page.
- Whether the PAN may be published (About page and footer).
- Delivery areas, charges and pickup address; sale, cancellation and refund terms.
- Payment QR image and bank/account details; whether the QR can be paid from India (UPI) or abroad.
- EXIM code, VAT treatment of exports, and the INR rate to show; which products are available for export.
- Hosting (Vercel suggested).
- Product list, prices, photos, logo.
- Tax-invoice format: the firm is VAT-registered; confirm with the accountant whether invoices must show PAN and VAT.
- Resend account, a domain for sending email, and the owner's email address (FR-10).
- The live domain for `NEXT_PUBLIC_SITE_URL` (search engines and share previews).

### Next
- Connect MongoDB Atlas, seed demo data, re-test on the real cluster.
- Payment screenshots and invoices in a private Google Drive folder, linked from the sheet row.
