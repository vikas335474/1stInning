# Current status

Updated 1 January 2027.

The six MVP build phases from the product specification are implemented and pushed to `main` on GitHub (`vikas335474/1stInning`) and Origin (`vikas-gupta-dev/1stinning`).

The published app is private. Only a signed-in owner can open it. It has no custom domain yet.

Live sign-up was still failing with a 500 after earlier publishes. The latest published code changes the hosted API handler so it can accept the request shapes the host sends. That live sign-up path has not been rechecked from this environment, because the private app turns away requests that are not signed in. Confirmation email on the live app is sent as `1stInning <admin@the1stinning.com>` and needs Resend to accept that sender. `RESEND_API_KEY` is bound to the app.

## Build phases

| Phase | Status | What shipped |
| --- | --- | --- |
| 1. Auth, team creation, roster | Done | Email/password, magic link, email confirmation, roles, team creation, roster, invite links, invite email when a provider accepts the send |
| 2. Events and RSVP | Done | Practices, matches, tournaments, weekly series, location, Yes/No/Maybe, reminders, attendance |
| 3. Insights | Done | Attendance rate, most and least match attendance, weekly summary |
| 4. PWA and notifications | Done for in-app notices and email | Installable app, offline schedule viewing, in-app notices, email when sending succeeds. Push notifications are not built yet. |
| 5. Polish and SEO pages | Done | Homepage, comparison pages, sport pages, per-page titles, canonical tags, sitemap, and prerendered public HTML. Search engines still cannot crawl the current app while it stays private. |
| 6. Usage tracking and soft limits | Done | Usage counters, 3-team free cap, soft event tracking that does not block the free plan |

Also shipped from the nice-to-have list: roster CSV and attendance CSV.

## Next plan

Photo uploads and push notifications are now part of the plan. They are not built yet.

| Item | Status | Plan |
| --- | --- | --- |
| Cloudflare hosting and `the1stinning.com` | Ready to start | Follow [CLOUDFLARE.md](CLOUDFLARE.md). The domain can stay registered at Hostinger. Cloudflare becomes the DNS host, and the Worker serves the site. |
| SEO crawl files and public pages | Done for the current host | Public pages have their own titles, descriptions, and canonical tags. The sitemap lists the homepage, comparison pages, and sport pages. A blog is still not written. Crawlers cannot index the app until it is public. |
| Photo uploads | Planned | Store team and event photos in R2. Coaches and owners upload and delete. Team members can view. Files stay team-scoped and are served through the app, not as public bucket links. Accept JPEG, PNG, and WebP, with a size limit. |
| Push notifications | Planned | Add Web Push on top of the current in-app notices. A signed-in member can allow notifications. Announcements, schedule changes, and RSVP reminders send a push when a subscription exists. In-app notices and email stay as the fallback. On iPhone, the person has to add the app to the Home Screen before the browser will allow push. |

Suggested order: move the site to Cloudflare and `the1stinning.com`, then add photo uploads, then add push notifications. Photo uploads depend on R2, which belongs on the Cloudflare account.

## Not in this next plan

- Payment tracking for who paid and who owes
- A blog
- Paid plans, club features, Stripe, native apps, and localization

Out of scope for the MVP, and still out of scope: video analysis, league websites, live scoring, advanced statistics, and payment processing.

## How the two runtimes differ

Local development uses the Cloudflare Vite plugin, a local D1 database, and the demo coach account printed by `npm run db:seed`.

The current published app serves the same screens and API from `/api`. It stores data in its own Postgres database. Demo accounts are not seeded there. New accounts must confirm email before they can sign in.

A Cloudflare deployment would use the Worker, D1, and KV already used in local development. It would not reuse the current published Postgres database.

## Checks

`npm test` last passed on 1 January 2027: 4 files, 15 tests.

Local hosted sign-up returned a confirmation step. The live private app still needs a signed-in check of **Create free team** on `/sign-up`.
