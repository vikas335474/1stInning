# Current status

Updated 1 January 2027.

The six MVP build phases from the product specification are implemented and pushed to `main` on GitHub (`vikas335474/1stInning`) and Origin (`vikas-gupta-dev/1stinning`).

The site is live at `the1stinning.com`. Browser push notifications are now turned on live: the VAPID keys are set in Cloudflare. The earlier Grok Build copy can stay private.

Live sign-up was still failing with a 500 after earlier publishes. The latest published code changes the hosted API handler so it can accept the request shapes the host sends. That live sign-up path has not been rechecked from this environment, because the private app turns away requests that are not signed in. Confirmation email on the live app is sent as `1stInning <admin@the1stinning.com>` and needs Resend to accept that sender. `RESEND_API_KEY` is bound to the app.

## Build phases

| Phase | Status | What shipped |
| --- | --- | --- |
| 1. Auth, team creation, roster | Done | Email/password, magic link, email confirmation, roles, team creation, roster, invite links, invite email when a provider accepts the send |
| 2. Events and RSVP | Done | Practices, matches, tournaments, weekly series, location, Yes/No/Maybe, reminders, attendance |
| 3. Insights | Done | Attendance rate, most and least match attendance, weekly summary |
| 4. PWA and notifications | Done, push live | Installable app, offline schedule viewing, in-app notices, email when sending succeeds, and opt-in Web Push for announcements, new and cancelled events, and RSVP reminders. Push is enabled on the live site; the VAPID keys are set in Cloudflare. |
| 5. Polish and SEO pages | Done | Homepage, walkthrough, questions, feature pages, sport pages, a blog at `/blog`, coach guides at `/guides`, per-page titles, canonical tags, sitemap, structured data, and prerendered public HTML on `the1stinning.com`. |
| 6. Usage tracking and soft limits | Done | Usage counters, 3-team free cap, soft event tracking that does not block the free plan |

Also shipped from the nice-to-have list: roster CSV and attendance CSV, a CSV roster import with column mapping, and a calendar (`.ics`) schedule import.

## Shipped since the MVP

Developments that went live on `main` after the six MVP phases:

- **Push notifications, live.** Opt-in Web Push is enabled on the live site. The VAPID keys are set in Cloudflare, the client service worker at `/sw.js` subscribes per device, and announcements, new and cancelled events, and RSVP reminders now arrive as device notifications.
- **SEO content pages.** A blog at `/blog` (an index and three posts) and coach landing guides at `/guides` (free RSVP for coaches, attendance for volunteer coaches) are published, prerendered, and in the sitemap.
- **Comparison content removed.** The old comparison landing pages are gone. The standalone feature pages at `/features/*` replace them, and the former `/alternatives/*` routes 301-redirect to them.
- **Audit fixes.** The page-title bug on trailing-slash URLs is fixed, Privacy, Terms, and Support pages are published (contact `admin@the1stinning.com`), and attendance data integrity is hardened: future and draft marks are excluded from rates, rankings, and exports; Copy from RSVP fills unmarked rows by default with a preview, a separate confirmed overwrite, and an Undo; there is an audit of who changed a mark; same-name players are disambiguated with a confirm-before-invite step; staff and player headcounts are separated; and RSVP notes save reliably.
- **Usability.** A Team Home next-action landing, a compact accessible roll call, smarter reminder controls, CSV roster import, and team archive with season rollover.
- **Bring-your-data-in import.** A roster CSV import with column mapping and an `.ics` calendar schedule import, both with a preview before they apply. Importing past attendance is deferred.

## Next plan

Player photos, roster contact details, the site admin page, and a sports-branded interface are built. Push notifications are built and live.

| Item | Status | Plan |
| --- | --- | --- |
| Cloudflare hosting and `the1stinning.com` | Live | The Worker serves `the1stinning.com`. |
| Roster contact and photos | Done | Coaches can save a player photo, email, phone, address, and guardian contact. Team notices and RSVP reminders email those addresses when the person has not joined yet. Phone numbers are shown for the coach to call or text. The app does not send SMS. |
| Site admin | Done | The site owner can open `/admin` to see accounts, teams, and the activity log, pause team creation or a team, change the free team limit, and publish a promotion. |
| SEO crawl files and public pages | Done for `the1stinning.com` | Public pages have their own titles, descriptions, canonical tags, and a share image. The sitemap lists the homepage, walkthrough, questions, feature pages, sport pages, the blog, and the coach guides. The blog is now written: an index and three posts at `/blog`, plus two coach guides at `/guides`. Google still needs Search Console and the sitemap submitted before ranking can be measured. |
| Photo uploads | Player photos done | Player photos are stored with the roster and served only to signed-in team members. Team and event photo albums are not built. |
| Push notifications | Done, live | Web Push runs on top of the current in-app notices. A signed-in member opts in per device from the Notices page. Announcements, new and cancelled events, and RSVP reminders send a push when a subscription exists. In-app notices and email stay as the fallback. On iPhone, the person has to add the app to the Home Screen before the browser will allow push. `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` are set in Cloudflare, so push is turned on on the live site. |
| Data import | Done | Coaches can bring their data in. A roster CSV import maps the file's columns to roster fields and previews the rows before applying. A calendar (`.ics`) schedule import previews events and weekly series before applying. Importing past attendance is deferred. |

With push notifications live, the next remaining product item is volunteer slots on an event (PLAN.md step 2), then a simple lineup (step 3). The ordered roadmap and the marketing plan are in [PLAN.md](PLAN.md).

## Not in this next plan

- Payment tracking for who paid and who owes
- Paid plans, club features, Stripe, native apps, and localization

Out of scope for the MVP, and still out of scope: video analysis, league websites, live scoring, advanced statistics, and payment processing.

## How the two runtimes differ

Local development uses the Cloudflare Vite plugin, a local D1 database, and the demo coach account printed by `npm run db:seed`.

The current published app serves the same screens and API from `/api`. It stores data in its own Postgres database. Demo accounts are not seeded there. New accounts must confirm email before they can sign in.

A Cloudflare deployment would use the Worker, D1, and KV already used in local development. It would not reuse the current published Postgres database.

## Checks

`npm test` last passed on 1 January 2027: 11 files, 44 tests. The suite now also covers data integrity, the roster CSV import, the `.ics` calendar import, smarter reminders, the Team Home landing, and team archive and season rollover. The push suite checks subscription storage and a full aes128gcm encrypt/decrypt round-trip. New passwords must be at least 10 characters and include a letter and a number.

Local hosted sign-up returned a confirmation step. The live private app still needs a signed-in check of **Create free team** on `/sign-up`.
