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
cp apps/web/.env.example apps/web/.env.local   # then set MONGODB_URI
npm run dev                 # http://localhost:3000
```

Other commands (run from the repo root): `npm run build`, `npm run lint`, `npm run typecheck`.

Database: MongoDB through Mongoose. Models are in `apps/web/src/models/`; call `connectDb()` from `src/lib/db.ts` before querying. Load demo data with `npm run db:seed -w @pitl/web`.

Admin panel: `/admin`. There is no public sign-up; create the first owner account (or reset a password) with:

```bash
npm run admin:create -w @pitl/web -- --email owner@example.com --name "Owner Name" --role OWNER
```

It asks for the password without showing it. Owners can do everything; staff can edit products but change prices only if `canEditPrices` is set on their account.

> The npm scripts call Node directly because the folder name contains `&`, which breaks Windows command shims.
