# Pawan International Trade and Logistics — Website

Monorepo for the business website: catalog, cart, guest checkout, QR payment, WhatsApp ordering, Request a Quote, admin panel, invoices, Google Sheets records.

## Structure

```
apps/
  web/        Next.js app (front end + back end via Server Actions and Route Handlers)
packages/     shared code (later)
docs/
  DAILY_PROGRESS.md        work log, newest day first
  design-system/MASTER.md  colours, type, spacing, components
```

## Getting started

```bash
npm install                 # installs all workspaces
cp apps/web/.env.example apps/web/.env   # then set MONGODB_URI
npm run dev                 # http://localhost:3000
```

Other commands (run from the repo root): `npm run build`, `npm run lint`, `npm run typecheck`.

Database: MongoDB through Mongoose. Models are in `apps/web/src/models/`; call `connectDb()` from `src/lib/db.ts` before querying. Load demo data with `npm run db:seed -w @pitl/web`.

Admin panel: `/admin`. There is no public sign-up; there is one admin account. Create it (or reset its password) with:

```bash
npm run admin:create -w @pitl/web -- --email owner@example.com --name "Owner Name"
```

With `ADMIN_EMAIL`, `ADMIN_NAME` and `ADMIN_PASSWORD` set in `apps/web/.env`, plain `npm run admin:create -w @pitl/web` is enough; otherwise it asks for the password without showing it. To move the account to another email address, add `--replace`. Both a reset and a move sign the account out of every device.

Product photos are stored on Cloudinary. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in `apps/web/.env`; without them the product form can't upload and products show their category placeholder. Photos go from the browser straight to Cloudinary (folder `pitl/products`) and are resized there on delivery.

Google Sheet record (FR-17): every quote request, enquiry and order is copied to one Google Sheet, one tab per month (e.g. `2026-12 Dec`, from the reference number), and status changes update the same row. The website posts each row to an Apps Script web app bound to the sheet (`apps/web/apps-script/Code.gs`); set `GOOGLE_SCRIPT_URL` and `GOOGLE_SCRIPT_SECRET` (see `.env.example`). Writes go through an outbox in MongoDB: the record and its sheet job are saved in one transaction, the row is written after the response, and failures retry with backoff for about a day and a half. Schedule `GET /api/cron/outbox` (once a day on the Vercel Hobby plan, every 15 minutes on Pro, with `Authorization: Bearer $CRON_SECRET`) so retries happen even when nobody is using the site. The admin dashboard says when the sheet isn't connected or writes keep failing.

Tests (run from the repo root):

```bash
npm test            # unit tests: prices and totals, checkout rules, order/invoice numbering, CSV import, encryption, env check
npm run test:e2e    # browser tests: a Nepal order through payment and invoice, and orders from India, in English and Nepali
```

The browser tests start their own throwaway MongoDB and a dev server on port 3300 with its own build folder (`.next-e2e`), so they never touch Atlas and can run while `npm run dev` is up. Email, Google Sheets and Cloudinary are switched off for them. They use Microsoft Edge; on a machine without it, run `npx playwright install chromium` and set `PW_CHANNEL=chromium`. The first run downloads a MongoDB binary and compiles the site, so it takes a few minutes.

GitHub Actions (`.github/workflows/ci.yml`) runs typecheck, lint, the unit tests and the browser tests (in Chromium) on every pull request into `main` and every push to `main`. Merge only when both checks are green.

Going live: follow [docs/DEPLOY.md](docs/DEPLOY.md); `npm run launch:reset -w @pitl/web` clears the test orders and restarts numbering at 00001 (it shows what it would delete first). `npm run env:check -w @pitl/web -- --launch` checks the environment variables without printing them. Who works on what: [docs/WORK_SPLIT.md](docs/WORK_SPLIT.md).

> The npm scripts call Node directly because the folder name contains `&`, which breaks Windows command shims.
