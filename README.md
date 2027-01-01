# 1stInning

Mobile-first team management for volunteer coaches, managers, and parents. The public pages use a field-green brand, a diamond logo, and sport photographs. This repository covers accounts, teams, roster, invites, schedule, RSVP, attendance, practical insights, team announcements, event comments, calendar export, in-app notices, CSV export, and an installable offline schedule.

Free plan: unlimited roster, unlimited events, ad-free, up to 3 owned teams per account.

Current phase status and the live-app notes are in [STATUS.md](STATUS.md). The feature roadmap, the build order, and the marketing plan are in [PLAN.md](PLAN.md). The Cloudflare and `the1stinning.com` move is in [CLOUDFLARE.md](CLOUDFLARE.md). Public visitors can follow the walkthrough at `/walkthrough` and the questions at `/faq`. Privacy, terms, and support pages are published at `/privacy`, `/terms`, and `/support`, and are linked from the footer on every screen.

## Stack

- React, Vite, TypeScript, Tailwind, shadcn/ui
- Hono API on Cloudflare Workers for local development
- Cloudflare D1 (SQLite) with Drizzle ORM for local development
- Sessions in D1 locally, with KV used for auth rate limits
- Local development through Wrangler / the Cloudflare Vite plugin (no Cloudflare account required)
- The published app serves the same API from `/api` and stores data in its Postgres database. Nested `/api/...` paths are rewritten to that API. The published app does not use the local D1 database or the demo seed.

## Run locally

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

The dev server listens on [http://127.0.0.1:8787](http://127.0.0.1:8787).

Local D1 state is stored under `.wrangler/` and survives restarts. Do not commit that folder.

If the demo coach already owns 3 teams from earlier checks, reset the local database, then migrate and seed again:

```bash
rm -rf .wrangler/state/v3/d1
npm run db:migrate
npm run db:seed
```

### Demo login

- Email: `coach@1stinning.local`
- Password: printed by `npm run db:seed` for the local database only
- Sample team: Riverside United U12
- The seed adds upcoming events, two past training sessions, one past match, attendance history, two announcements, and one match comment.

A sample parent is also seeded so you can try guardian RSVP:

- Email: `parent@1stinning.local`
- Password: the same local password printed by the seed
- Linked player: Maya Chen

New accounts need a password of at least 10 characters with a letter and a number, and must confirm the email before they can sign in. Magic links and confirmation links work without an email provider while you run the app on this machine: the one-time URL is printed in the server log. The API never returns that link. A hosted copy of the app emails the link, and needs `RESEND_API_KEY` for that delivery. Until that key is set, hosted sign-up returns a clear error instead of creating an account that cannot be confirmed.

Demo accounts are seeded only into the local database. The seed refuses to run when `NODE_ENV` is `production`. Do not run the seed against a live database.

If `RESEND_API_KEY` is set in `.dev.vars`, the app will try Resend and still keep a local fallback when sending fails.

## Schedule, RSVP, and attendance

1. Sign in as the demo coach and open **Riverside United U12**.
2. Open **Schedule**. The sample team already has a training session and a match. Soccer teams use **Training** and **Match** labels.
3. Coaches and owners can add a one-off event or a weekly series. A series needs an end date or an occurrence count (up to 52). Each date is stored separately so people can RSVP per occurrence.
4. Open an event to RSVP Yes / No / Maybe with an optional note. Parents RSVP for themselves. If a parent is linked to a player, they can also RSVP for that player from the same page.
5. Coaches can see who has not responded and use **Remind people who have not responded**. The button shows how many people are reachable and is disabled when nobody is reachable or the session has already started; a repeat within a minute is skipped. If email cannot be sent, the reminder is stored and shown as an in-app notice on the team schedule and event page.
6. Coaches mark attendance as Present, Absent, Late, or Excused. For coaches the event page opens with a compact one-row-per-player roll call above the RSVP forms, with a sticky Copy from RSVP bar. **Copy from RSVP** marks Yes as present and No as absent, and leaves Maybe and no-response unmarked. By default it only fills players who have no mark yet, so manual corrections are kept; it shows a preview of how many rows change first, and overwriting existing marks is a separate confirmed action with an Undo. Marks on sessions that have not started yet are drafts and do not count toward rates, rankings, or exports until the session's start time passes.
7. Open a player from the roster and choose **Attendance** to see that player’s history.

Editing a single occurrence updates that date only. For a weekly series, coaches can also update the title, type, location, and notes for that date and later dates. Start and end times stay per occurrence. Cancelling a date cancels that occurrence only; later dates in the series stay scheduled.

Parents and players can view the schedule and RSVP. They cannot create or cancel events or mark attendance.

## Insights

Open **Insights** on a team. Team members can view:

- Attendance rate per player, from recorded marks. Present and Late count as attended. Excused marks stay out of the rate.
- Who has attended the most and fewest matches or games. There is no minutes-played field yet, so match and tournament attendance is the playing-time stand-in and is labelled that way.
- A weekly summary in plain language, for example “3 players missed the last 2 training sessions.”

Insights are computed from D1 for that `team_id`. Another team’s data is not returned.

## Messaging

- Coaches and owners post team announcements on **Messages**. All team members can read them.
- Team members can comment on an event page. Refresh after posting is enough; there is no live socket.
- Members of another team cannot read or post announcements or comments.

## Calendar export

Signed-in team members can download the team schedule as an iCal file from **Schedule**.

Coaches and owners can also create a subscribe URL. Google Calendar can add the same feed with **From URL**. The token is team-scoped: it returns only that team’s events.

To revoke a subscribe link, use **Revoke subscribe link** on the Schedule page. To rotate it, use **Rotate subscribe link**. Rotation shows a new URL once and turns the previous URL off. The raw token is not stored; only a hash is kept in D1.

## Notices, export, and the installable app

- Coaches and owners post announcements, add events, cancel events, and send RSVP reminders. Other active team members get an in-app notice. If `RESEND_API_KEY` is set, the app also tries email and still keeps the in-app notice when sending fails.
- Members can also opt in to Web Push per device from **Notices**. When push is set up, the same announcements, new and cancelled events, and RSVP reminders arrive as a device notification even when the app is closed. Push needs a VAPID keypair in `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`; without them the opt-in is hidden and nothing else changes. On iPhone the app must be added to the Home Screen first. Generate a keypair with `npx web-push generate-vapid-keys` or any P-256 VAPID generator.
- Open **Notices** in the header to read them. Notices stay scoped to the signed-in account.
- Roster CSV export is available to team members. Attendance CSV export is available to coaches and owners. Coaches and owners can also import a roster from CSV: the file is previewed (rows to add, duplicates, and bad rows) before it is applied, a per-column selector maps each column to a roster field when the headers are not recognised, and a file exported from the roster re-imports cleanly.
- Coaches and owners can import a schedule from a calendar (`.ics`) file. The import previews the events first; a weekly repeating event becomes a weekly series, and other repeats become one-off events. Up to 500 events are imported at once. Importing past attendance is not part of this yet.
- The app can be installed from a browser that supports install prompts. After the schedule or an event has been opened online, those reads can be viewed again while offline. RSVP changes still need a connection.
- Marketing pages live at `/features/free-rsvp`, `/features/weekly-schedule`, and a sport page for each supported sport except custom. A blog lives at `/blog` (an index and three posts) and coach guides live at `/guides/free-rsvp-for-coaches` and `/guides/attendance-for-volunteer-coaches`. Those public pages have their own titles, descriptions, and canonical URLs. The sitemap lists them. The old `/alternatives/*` routes 301-redirect to the standalone feature pages.
- Usage counters track owned teams, roster size, events created, and RSVP submissions. The free plan still allows unlimited roster and events. 500 events is a soft tracking limit, not a block. Owning a 4th team is still blocked.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Migrate, seed if needed, start Vite + Worker on port 8787 |
| `npm run db:migrate` | Apply D1 migrations to the local database |
| `npm run db:seed` | Insert the demo coach, parent, sample team, attendance history, announcements, and events if missing |
| `npm test` | Run auth, team-scoping, free-plan, event, RSVP, attendance, insights, messaging, iCal, notices, CSV, and usage tests |
| `npm run typecheck` | Typecheck the UI, Worker, and config |
| `npm run build` | Production build of the SPA and Worker, prerendered public pages, sitemap, then Postgres migrations when `DATABASE_URL` is set |
| `npx tsx scripts/hosted-smoke.ts` | Exercise the published API path against a local Postgres fallback |

## Published app

The live site is `the1stinning.com`. Sign-up sends a confirmation email from `1stInning <admin@the1stinning.com>` and does not print the link in a browser. If Resend rejects the send, sign-up returns an error and the account stays unconfirmed. Resend must allow that sender on `the1stinning.com`.

Browser push is turned on on the live site: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` are set in Cloudflare, so the opt-in appears on the Notices page.

The site owner opens **Admin** after signing in. If `SITE_ADMIN_EMAIL` is set, that account is the owner. If it is not set, the earliest account is the owner.

The published database starts empty. Create an account, confirm it, then create a team. The local demo login does not exist on the published app.

## Current coverage

- Email/password and magic-link auth with hashed passwords, email confirmation, and a session cookie
- Roles: Owner, Coach/Manager, Parent, Player
- Team creation with sport, age group, and season; an owner can archive a team or roll it over to a new season (archived teams keep their history and do not use a free-team slot)
- Roster add/edit/remove, player photo, contact email and phone, guardian contact, invite links, and parent-player links
- Site admin page for promotions, team onboarding limits, paused teams, and the activity log
- Team Home landing that shows the next session and one direct next action, past registers needing review, and the next setup step for a new team
- Schedule for practices/training, matches/games, and tournaments, including weekly series, with CSV roster import (column mapping) and calendar (`.ics`) schedule import
- RSVP with counts, unanswered list, and in-app reminders
- Attendance marking, copy from RSVP, and per-player history
- Practical insights from recorded attendance
- Team announcements and event comments
- iCal download and a revocable team subscribe URL
- Server-side team membership checks and a 3-team free cap
- In-app notices, with email when a provider is configured, and opt-in Web Push per device when VAPID keys are set
- Installable app and offline viewing of the last saved schedule and RSVP
- Roster and attendance CSV export
- Sport pages, feature pages, a blog, and coach guides, all with structured data
- Usage tracking and a soft event limit that does not block the free plan
