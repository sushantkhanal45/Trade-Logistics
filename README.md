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
npm install                 # installs all workspaces, generates the Prisma client
cp apps/web/.env.example apps/web/.env.local
cp apps/web/.env.example apps/web/.env    # for the Prisma CLI
npm run dev                 # http://localhost:3000
```

Other commands (run from the repo root): `npm run build`, `npm run lint`, `npm run typecheck`.

Database commands: `npm run db:validate -w @pitl/web`, `npm run db:migrate -w @pitl/web`.

> The npm scripts call Node directly because the folder name contains `&`, which breaks Windows command shims.
