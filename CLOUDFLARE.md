# Move 1stInning to Cloudflare and the1stinning.com

This is the production move. Local development already runs on the Cloudflare Vite plugin. The current live copy is a separate private app with its own Postgres database. That database does not move to Cloudflare by itself. The Cloudflare site starts with an empty D1 database unless a separate export and import is done first.

Use `the1stinning.com`. Keep the domain registered at Hostinger if you want. Cloudflare only needs to become the DNS host.

## Before you start

- A Cloudflare account
- Access to the Hostinger DNS or nameserver page for `the1stinning.com`
- The Resend account that will send confirmation, invite, and notice email
- Node.js and this repository

`wrangler.jsonc` already has the production D1 and KV ids, and `APP_ORIGIN` is `https://the1stinning.com`. Keep those bindings named `DB` and `SESSIONS`.

`npm run build` in this repo also prepares the current published host and runs Postgres migrations. For Cloudflare, build the Worker, then write the public SEO pages and sitemap for `the1stinning.com` before deploy:

```bash
npx tsc -b && npx vite build
node scripts/prepare-host-dist.mjs
PUBLIC_SITE_ORIGIN=https://the1stinning.com npx tsx scripts/prerender-seo.mjs
PUBLIC_SITE_ORIGIN=https://the1stinning.com npx tsx scripts/write-seo-files.mjs
```

The prerender step writes the public pages into `dist/client`, which is the folder the Worker deploy uploads.

## Steps

1. Create or sign in to a Cloudflare account.

2. In Cloudflare, add `the1stinning.com`. Choose the Free plan unless you already need a paid one. Cloudflare will show two nameservers for this zone.

3. In Hostinger, open the domain and replace the current nameservers with the two nameservers Cloudflare showed. Do not invent nameserver values. Use only the ones on the Cloudflare zone page.

4. Wait until Cloudflare marks the zone Active. This can take a while after the nameserver change.

5. Log Wrangler in from this repository:

```bash
npx wrangler login
```

6. The production D1 database and KV namespace are already created. `wrangler.jsonc` already contains their ids. Create them again only if those ids are removed.

7. Keep the binding names `DB` and `SESSIONS` in `wrangler.jsonc`.

8. `APP_ORIGIN` is already set to `https://the1stinning.com` in `wrangler.jsonc`.

9. Build, then deploy the Worker and its static files:

```bash
npx tsc -b && npx vite build
node scripts/prepare-host-dist.mjs
PUBLIC_SITE_ORIGIN=https://the1stinning.com npx tsx scripts/prerender-seo.mjs
PUBLIC_SITE_ORIGIN=https://the1stinning.com npx tsx scripts/write-seo-files.mjs
npx wrangler deploy
```

10. Apply the schema to the remote database. Do not run the demo seed against production.

```bash
npx wrangler d1 migrations apply first-inning-db --remote
```

11. Store the email key as a Worker secret. Paste the value only into the Wrangler prompt, not into a file in the repo.

```bash
npx wrangler secret put RESEND_API_KEY
```

12. In Resend, verify `the1stinning.com` and allow `admin@the1stinning.com` as a sender. The app sends confirmation, invite, and notice email as `1stInning <admin@the1stinning.com>`. Resend has to accept that sender before those emails can be delivered.

Optional: to turn on Web Push, generate a VAPID keypair (`npx web-push generate-vapid-keys`) and store the keys as Worker secrets. The public key is not secret, but storing all three together keeps them in one place. Until they are set, the push opt-in is hidden and everything else works unchanged.

```bash
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put VAPID_SUBJECT   # e.g. mailto:admin@the1stinning.com
```

13. Attach the domain to the Worker. In `wrangler.jsonc`:

```json
"routes": [
  { "pattern": "the1stinning.com", "custom_domain": true }
]
```

Then deploy again:

```bash
npx wrangler deploy
```

If an A or CNAME record already exists for `the1stinning.com`, remove that record first. Cloudflare creates the Worker DNS record and certificate when the custom domain is attached. A certificate can take a few minutes.

14. If `www.the1stinning.com` should open the same site, add a Cloudflare redirect from `www` to `the1stinning.com`. A Worker custom domain matches only the exact hostname.

15. Check the live site:

- `https://the1stinning.com/api/health` returns the health JSON
- Create an account and confirm the email arrives
- Sign in, create a team, and open the schedule

## After the domain works

The current private app can stay up until the Cloudflare site has been checked. Accounts created on the current app are not on the Cloudflare database.

Photo uploads and push notifications are the next build items. Photo uploads need an R2 bucket on this same Cloudflare account. Push notifications can be added after the Worker is live on `the1stinning.com`.
