# Current status

Updated 1 January 2027.

The six MVP build phases from the product specification are implemented and pushed to `main` on GitHub (`vikas335474/1stInning`) and Origin (`vikas-gupta-dev/1stinning`).

The site is live at `the1stinning.com`. The earlier Grok Build copy can stay private.

Live sign-up was still failing with a 500 after earlier publishes. The latest published code changes the hosted API handler so it can accept the request shapes the host sends. That live sign-up path has not been rechecked from this environment, because the private app turns away requests that are not signed in. Confirmation email on the live app is sent as `1stInning <admin@the1stinning.com>` and needs Resend to accept that sender. `RESEND_API_KEY` is bound to the app.

## Build phases

| Phase | Status | What shipped |
| --- | --- | --- |
| 1. Auth, team creation, roster | Done | Email/password, magic link, email confirmation, roles, team creation, roster, invite links, invite email when a provider accepts the send |
| 2. Events and RSVP | Done | Practices, matches, tournaments, weekly series, location, Yes/No/Maybe, reminders, attendance |
| 3. Insights | Done | Attendance rate, most and least match attendance, weekly summary |
| 4. PWA and notifications | Done | Installable app, offline schedule viewing, in-app notices, email when sending succeeds, and opt-in Web Push for announcements, new and cancelled events, and RSVP reminders. |
| 5. Polish and SEO pages | Done | Homepage, walkthrough, questions, feature pages, sport pages, per-page titles, canonical tags, sitemap, structured data, and prerendered public HTML on `the1stinning.com`. |
| 6. Usage tracking and soft limits | Done | Usage counters, 3-team free cap, soft event tracking that does not block the free plan |

Also shipped from the nice-to-have list: roster CSV export, attendance CSV export, and roster CSV import.

## Usability polish (from the January 2027 audits)

- Team home is now a landing, not four bare nav cards: the next session with date, venue, and player counts plus one direct action, past registers still needing attendance, and the next setup step for a new or empty team. An "as of" timestamp shows when the data was read.
- Roll call is reachable without scrolling past every RSVP form: for coaches a compact, one-row-per-player register sits near the top of the event page, with accessible button names (each names the player and status), visible keyboard focus, and a sticky copy-from-RSVP action bar.
- RSVP reminders show the reachable recipient count and the delivery channel before sending, are disabled when nobody is reachable or the session has already started, and ignore repeated clicks within a minute so a reminder is not sent twice.
- CSV roster import on the roster page: a file or pasted CSV is previewed (rows to add, duplicates, and any bad rows) before import. A file exported from the roster re-imports cleanly; duplicates (same name and jersey) are skipped by default.
- Season rollover and team archive: an owner can archive a team (its history stays readable and it stops using a free-team slot) or roll it over to a new season, which copies the roster into a fresh team and archives the old one.

## Next plan

Player photos, roster contact details, the site admin page, and a sports-branded interface are built. Push notifications are now built too.

| Item | Status | Plan |
| --- | --- | --- |
| Cloudflare hosting and `the1stinning.com` | Live | The Worker serves `the1stinning.com`. |
| Roster contact and photos | Done | Coaches can save a player photo, email, phone, address, and guardian contact. Team notices and RSVP reminders email those addresses when the person has not joined yet. Phone numbers are shown for the coach to call or text. The app does not send SMS. |
| Site admin | Done | The site owner can open `/admin` to see accounts, teams, and the activity log, pause team creation or a team, change the free team limit, and publish a promotion. |
| SEO crawl files and public pages | Done for `the1stinning.com` | Public pages have their own titles, descriptions, canonical tags, and a share image. The sitemap lists the homepage, walkthrough, questions, feature pages, and sport pages. A blog is still not written. Google still needs Search Console and the sitemap submitted before ranking can be measured. |
| Photo uploads | Player photos done | Player photos are stored with the roster and served only to signed-in team members. Team and event photo albums are not built. |
| Push notifications | Done | Web Push runs on top of the current in-app notices. A signed-in member opts in per device from the Notices page. Announcements, new and cancelled events, and RSVP reminders send a push when a subscription exists. In-app notices and email stay as the fallback. On iPhone, the person has to add the app to the Home Screen before the browser will allow push. Needs `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`; push is hidden in the UI until they are set. |

With push notifications built, the next remaining product item is volunteer slots on an event (PLAN.md step 2). The ordered roadmap and the marketing plan are in [PLAN.md](PLAN.md).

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

`npm test` last passed on 1 January 2027: 7 files, 34 tests. The push suite checks subscription storage and a full aes128gcm encrypt/decrypt round-trip. New passwords must be at least 10 characters and include a letter and a number.

Local hosted sign-up returned a confirmation step. The live private app still needs a signed-in check of **Create free team** on `/sign-up`.
