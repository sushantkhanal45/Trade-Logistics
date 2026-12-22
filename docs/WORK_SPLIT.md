# Work split

Two people work on this repo at the same time. Each part owns a set of folders, so the two parts can be built side by side without merge conflicts. If you need to change a file outside your part, tell the other person first, keep the change small, and push it the same day.

## Part A: Admin and data

What's left:
- Finish bulk product import and export (CSV), which is in progress.
- Connect MongoDB Atlas. Seed categories and products, then re-test the admin on the real cluster.
- Cloudinary product photos, once the account keys are ready.
- Google Sheets set up on the client's Google account.
- Payment screenshots and invoices saved to a private Google Drive folder and linked from the sheet row.
- Enter the client's real data: product list, prices, photos, logo.
- The admin dashboard, products, categories, quotes, enquiries, sign-in and admin accounts.

Owns:
- `apps/web/src/app/(admin)/**`, except the `orders/` and `settings/` folders under `(panel)/`
- `apps/web/src/components/admin/**`
- `apps/web/src/actions/admin/**`, except `orders.ts` and `settings.ts`
- `apps/web/src/lib/admin/**`, except `orders.ts`
- `apps/web/src/lib/auth/**`, `apps/web/src/lib/google/**`, `apps/web/src/lib/sheets/**`
- `apps/web/src/lib/catalog.ts`, `apps/web/src/lib/csv.ts`
- `apps/web/src/models/catalog.ts`, `apps/web/src/models/leads.ts`, `apps/web/src/models/admin.ts`
- `apps/web/scripts/**`, except `scripts/og/`
- `apps/web/next.config.ts`, `README.md`

## Part B: Store, orders and launch

What's left:
- Fill in the public pages once the client sends the details: phone and WhatsApp, email, office hours, map, delivery areas and charges, sale, cancellation and refund terms, and whether to show the PAN.
- Payment QR and bank details. Tax-invoice format, after the accountant confirms the PAN and VAT lines.
- Export details at checkout: EXIM code, VAT on exports, the INR rate, and which products can be exported.
- The admin Orders and Settings pages.
- Launch:
  - Vercel hosting, the domain, and `NEXT_PUBLIC_SITE_URL`.
  - The Resend sending domain and the owner's email.
  - A scheduler for `/api/cron/outbox`.
  - Environment variables on the host.
- A final pass on mobile layout, accessibility and page speed.

Owns:
- `apps/web/src/app/(site)/**`
- `apps/web/src/app/(admin)/admin/(panel)/orders/**` and `.../(panel)/settings/**`
- `apps/web/src/app/robots.ts`, `apps/web/src/app/sitemap.ts`, `apps/web/src/app/api/cron/**`
- `apps/web/src/components/`: `cart`, `checkout`, `contact`, `content`, `forms`, `invoice`, `layout`, `order`, `product`, `quote`, `trade`
- `apps/web/src/actions/`: `cart.ts`, `checkout.ts`, `order.ts`, `quote.ts`, `inquiry.ts`, `admin/orders.ts`, `admin/settings.ts`
- `apps/web/src/lib/`: `order.ts`, `format.ts`, `seo.ts`, `site-url.ts`, `secret-box.ts`, `email/**`, `admin/orders.ts`, `validation/**`
- `apps/web/src/models/orders.ts`, `apps/web/src/config/site.ts`, `apps/web/src/store/**`
- `apps/web/public/**`, `apps/web/scripts/og/**`

## Shared files

Both parts touch these files. Pull before you edit them, keep the change small, and push soon after.

| File | Rule |
|---|---|
| `apps/web/src/i18n/dictionaries/en.json` and `ne.json` | Change only your own blocks. Put a new block next to a related block of yours, never at the end of the file. Don't reformat the file. |
| `apps/web/src/models/index.ts`, `models/enums.ts` | Add lines only; don't reorder. |
| `apps/web/src/lib/outbox.ts`, `models/outbox.ts` | A adds Sheets and Drive jobs; B adds email jobs. Tell the other person before changing the shared parts (`enqueue`, `deliverOutbox`, retries). |
| `apps/web/src/lib/db.ts`, `apps/web/src/proxy.ts`, `apps/web/src/app/globals.css` | Ask first. |
| `package.json`, `package-lock.json` | Only one person installs packages at a time. Commit the lockfile together with `package.json`. |
| `apps/web/.env.example` | Append to your own section. |
| `docs/DAILY_PROGRESS.md` | Pull first. Add your entries under the day's date heading, then commit and push right away. |

## Git

- Each person works on their own branch from `main`: `sushant` for one, and a new branch for the other. Don't both push to the same branch.
- Start each day with `git pull origin main` (or `git rebase origin/main`) on your branch.
- Make small commits. Add files by path, not with `git add -A`, so the other part's files never slip into your commit.
- Open a pull request into `main` when a piece of work is finished, and merge often (daily if you can). Long-lived branches are where conflicts come from.
- Never commit `apps/web/.env`, `darta.jpg` or `pan.jpg`.

## Running the app at the same time

Two dev servers in the same folder share `apps/web/.next`, so on one computer use different ports (e.g. A on 3000, B on 3001), and don't run `npm run build` while the other person's dev server is running. Each person should use their own local or Atlas database name, so test data doesn't mix.
