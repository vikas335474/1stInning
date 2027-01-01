# Current status

Updated 1 January 2027.

The six MVP build phases from the product specification are implemented and pushed to `main` on GitHub (`vikas335474/1stInning`) and Origin (`vikas-gupta-dev/1stinning`). The latest commit on both remotes is `5f2d181`.

The published app is private. Only a signed-in owner can open it. It has no custom domain yet. A custom domain can be attached only after the app is public.

Live sign-up was still failing with a 500 after earlier publishes. The latest published code changes the hosted API handler so it can accept the request shapes the host sends. That live sign-up path has not been rechecked from this environment, because the private app turns away requests that are not signed in. Confirmation email on the live app also needs Resend to accept mail from `noreply@1stinning.com`. `RESEND_API_KEY` is bound to the app.

## Build phases

| Phase | Status | What shipped |
| --- | --- | --- |
| 1. Auth, team creation, roster | Done | Email/password, magic link, email confirmation, roles, team creation, roster, invite links, invite email when a provider accepts the send |
| 2. Events and RSVP | Done | Practices, matches, tournaments, weekly series, location, Yes/No/Maybe, reminders, attendance |
| 3. Insights | Done | Attendance rate, most and least match attendance, weekly summary |
| 4. PWA and notifications | Done | Installable app, offline schedule viewing, in-app notices, email when sending succeeds |
| 5. Polish and SEO pages | Done | Homepage, TeamSnap and Spond comparison pages, sport pages |
| 6. Usage tracking and soft limits | Done | Usage counters, 3-team free cap, soft event tracking that does not block the free plan |

Also shipped from the nice-to-have list: roster CSV and attendance CSV.

## Not done

These were listed in the specification and are not in the app:

- Photo uploads
- Payment tracking for who paid and who owes
- A blog
- Push notifications
- Cloudflare production hosting, R2 storage, and the `1stinning.com` domain
- Paid plans, club features, Stripe, native apps, and localization

Out of scope for the MVP, and still out of scope: video analysis, league websites, live scoring, advanced statistics, and payment processing.

## How the two runtimes differ

Local development uses the Cloudflare Vite plugin, a local D1 database, and the demo coach account printed by `npm run db:seed`.

The published app serves the same screens and API from `/api`. It stores data in its own Postgres database. Demo accounts are not seeded there. New accounts must confirm email before they can sign in.

## Checks

`npm test` last passed on 1 January 2027: 4 files, 15 tests.

Local hosted sign-up returned a confirmation step. The live private app still needs a signed-in check of **Create free team** on `/sign-up`.
