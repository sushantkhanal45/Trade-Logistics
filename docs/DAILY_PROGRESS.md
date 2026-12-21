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
- Database: Prisma 7.10.1 + PostgreSQL adapter. Schema for categories, products (estimated price, unit, min qty, stock), price-change log, orders and items (price snapshot), invoices (no-gap numbering, cancel and re-issue), quote requests, inquiries, admin users, settings, counters, audit log. Schema validated; client generated. **No database connected yet.**
- `.env.example` lists the settings needed; real `.env` files are git-ignored.

### Checks run
- `npm run typecheck` passes.
- `npm run lint` passes.
- `npm run build` passes; all pages pre-rendered for `en` and `ne`.
- Dev server: `/` redirects to `/en` or `/ne` by browser language; all pages return 200; unknown pages return 404; Nepali text renders; desktop and mobile screenshots checked.

### Issues found
- The folder name contains `&` (`Trade&Logistics-Pawan`). Windows `cmd.exe` treats `&` as a command separator, so standard npm script shims fail. Workaround: scripts in `apps/web/package.json` call Node directly. Renaming the folder (e.g. `Trade-Logistics-Pawan`) would remove the need for this.
- `npm audit` reports 3 high-severity issues inside the Prisma CLI's config loader (`effect` package). It only runs on developer machines; npm's suggested fix downgrades Prisma to v6, so it was not applied.
- Prisma picked a pre-release (8.0.0-rc) on first install; pinned to 7.10.1.

### Still open
- Business phone/WhatsApp number (needed before launch).
- Database provider (Neon or Supabase) and hosting (Vercel suggested).
- Product list, prices, photos, logo.

### Next
- Product catalog pages (list, category, product detail) reading from the database, with seed data.
- Admin login and product / estimated-price management.
