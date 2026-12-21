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

> The npm scripts call Node directly because the folder name contains `&`, which breaks Windows command shims.
