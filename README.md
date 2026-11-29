# Multi-Tenant SaaS

Clients and invoices for many companies. All companies share one MongoDB database, and every record is filtered by `companyId`.

Stack: Next.js 16, Prisma 6, MongoDB, next-auth v4, Tailwind 4.

## Setup

1. `cp .env.example .env` and fill in the values.
2. `npm install`
3. `npx prisma validate`
4. `npx prisma db push` (read the data warning below first)
5. `npx prisma db seed` (development only)
6. `npm run dev`

## Data warning

This schema is not compatible with records made by the old schema.
For **test data only**, `npx prisma db push --force-reset` **deletes all data** and starts fresh.
For real data, back up and migrate it before using the new schema.

## Checks before deploy

`npm run lint`, `npm run typecheck`, `npm run build`

## Rules for new code

- Call `requireTenant()` before reading or writing company data.
- Never take `companyId` from the browser.
- Put `companyId` in every query on clients and invoices.
- Stay on Prisma 6. Prisma 7 does not support MongoDB.
