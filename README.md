# RestaurantOS

[Open demo](https://restaurant-os-fawn.vercel.app/) · [Order rules](lib/order-machine.ts) · [Test scenarios](__tests__/scenarios/e2e.test.ts)

A restaurant workspace for taking orders, tracking kitchen tickets and keeping ingredient counts in sync.

**Next.js 16 · TypeScript · tRPC · Prisma · SQLite · Vitest**

## From table to kitchen

```mermaid
flowchart LR
  NEW --> ACCEPTED --> PREPARING --> READY
  READY --> SERVED --> CLOSED
  NEW --> CANCELLED
  ACCEPTED --> CANCELLED
```

The important boundary is **PREPARING**. A waiter can still cancel an accepted ticket. Once cooking starts, the server records the status change and deducts ingredients from the recipe in one database transaction. The kitchen receives an update over Server-Sent Events.

| Question | Start here |
| --- | --- |
| Which actions can a user take? | [Role permissions](lib/permissions.ts) |
| Can a ticket skip a step? | [Order state machine](lib/order-machine.ts) |
| When does stock change? | [Order mutations](server/routers/orders.ts) |
| How does the kitchen get updates? | [Event stream](app/api/sse/kitchen/route.ts) |

## Run locally

Use Node.js 22 and npm. In the project root, create a local `.env` with `DATABASE_URL="file:./dev.db"` and a fresh `AUTH_SECRET`. Generate the secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

```sh
npm ci
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000) and use a local demo account from [the seed file](prisma/seed.ts). Keep seeded accounts out of production.

## Check the business rules

Run `npm test -- --run` against a disposable local database. The [test suite](__tests__) covers order transitions, role permissions, tables and inventory. The kitchen event bus runs in memory, so a multi-instance deployment would need shared event delivery.
