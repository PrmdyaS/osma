# OSMA

Cashier and bookkeeping web app for OSMA artisan milk tea.

TanStack Start · Cloudflare Workers + D1 · Better Auth · AffectUI · Recharts · Bun · Ultracite (Biome)

## Run locally

```bash
bun install
cp .dev.vars.example .dev.vars   # set BETTER_AUTH_SECRET and SETUP_TOKEN
bun run db:migrate:local
bun run dev
```

Open http://localhost:3000. The first visit asks for the setup token and creates the Owner account. Everyone signs in with a name and password.

To empty the local database and start over, stop the dev server and run `bun run db:reset:local`.

## Checks

```bash
bun test src          # pricing, promo, void, report
bun run typecheck
bunx ultracite check
bun run test:e2e      # needs agent-browser, a running dev server and an EMPTY local database
```

The e2e script expects `SETUP_TOKEN=local-setup` (or export `SETUP_TOKEN`).

## Deploy (Cloudflare Workers Builds)

1. Cloudflare dashboard → Workers & Pages → Create → Import a repository → `osma`. Choose a `workers.dev` subdomain if asked.
2. Worker name `osma`, build command `bun run build`, deploy command `npx wrangler deploy`.
3. After the first deploy: Settings → Variables and Secrets → add two **secrets**: `BETTER_AUTH_SECRET` (32+ random characters) and `SETUP_TOKEN` (your own passphrase).
4. Open the `workers.dev` URL and create the Owner account.

Every push to `main` deploys again. A new file in `migrations/` is **not** applied by that build command: run `bun run db:migrate:remote` (after `bunx wrangler login`) before pushing code that needs it. `bun run deploy` does both steps from your own computer.

## Notes

- Online only; there is no offline mode.
- Dashboard has Daily, Weekly (Monday to Sunday) and Monthly views of a chosen date, plus Custom (From and To, shows Gross Profit). Daily and Weekly show Gross Profit (revenue − COGS); Monthly shows Net Profit (revenue − COGS − expenses). Delivery commission is shown separately and taken off neither.
- Cashflow counts delivery sales after commission, on the day of the sale.
- Stock tracking is switched off for now. Its database tables remain, unused.
- A login address is derived from the name, so names are unique and capitals do not matter.
- Times are stored in milliseconds and shown in WIB.
- Fonts: Bricolage Grotesque (headings) and Plus Jakarta Sans (text), bundled with the app. Icons from Lucide. AffectUI components are copied from its repository (MIT, see `src/components/ui/AFFECTUI-LICENSE`).
- The receipt is laid out for 58 mm paper and printed through the browser's print dialog.
