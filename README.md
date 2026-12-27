# POSPERAM

Cashier and bookkeeping web app for OSMA artisan milk tea.

TanStack Start · Cloudflare Workers + D1 · Better Auth · AffectUI · Recharts · Bun · Ultracite (Biome)

## Run locally

```bash
bun install
cp .dev.vars.example .dev.vars   # set BETTER_AUTH_SECRET and SETUP_TOKEN
bun run db:migrate:local
bun run dev
```

Open http://localhost:3000. The first visit asks for the setup token and creates the Owner account.

## Checks

```bash
bun test src          # pricing, promo, stock, void, report
bun run typecheck
bunx ultracite check
bun run test:e2e      # needs agent-browser, a running dev server and an EMPTY local database
```

The e2e script expects `SETUP_TOKEN=local-setup` (or export `SETUP_TOKEN`). Reset the local database with `rm -rf .wrangler/state && bun run db:migrate:local`.

## Deploy (Cloudflare Workers Builds)

1. Cloudflare dashboard → Workers & Pages → Create → Import a repository → `posperam`. Choose a `workers.dev` subdomain if asked.
2. Worker name `posperam`, build command `bun run build`, deploy command `npx wrangler deploy`.
3. After the first deploy: Settings → Variables and Secrets → add two **secrets**: `BETTER_AUTH_SECRET` (32+ random characters) and `SETUP_TOKEN` (your own passphrase).
4. Open the `workers.dev` URL and create the Owner account.

Every push to `main` deploys again. A new file in `migrations/` is **not** applied by the build: run `bun run db:migrate:remote` (after `bunx wrangler login`) before pushing code that needs it.

## Notes

- Online only; there is no offline mode.
- Net profit = revenue − delivery commission − ingredient cost − expenses. Restocks are inventory, see `docs/adr`.
- Times are stored in milliseconds and shown in WIB.
- Satoshi loads from Fontshare. AffectUI components are copied from its repository (MIT, see `src/components/ui/AFFECTUI-LICENSE`).
- The receipt is laid out for 58 mm paper and printed through the browser's print dialog.
