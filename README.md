# 1stInning

Mobile-first team management for volunteer coaches, managers, and parents. This repository covers accounts, teams, roster, invites, schedule, RSVP, and attendance.

Free plan: unlimited roster, unlimited events, ad-free, up to 3 owned teams per account.

## Stack

- React, Vite, TypeScript, Tailwind, shadcn/ui
- Hono API on Cloudflare Workers
- Cloudflare D1 (SQLite) with Drizzle ORM
- Sessions in D1, with a KV binding reserved for later session caching
- Local development through Wrangler / the Cloudflare Vite plugin (no Cloudflare account required)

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
- Password: `HarborPitch-12`
- Sample team: Riverside United U12
- The seed adds one upcoming training session and one upcoming match on that team.

A sample parent is also seeded so you can try guardian RSVP:

- Email: `parent@1stinning.local`
- Password: `HarborPitch-12`
- Linked player: Maya Chen

Magic links work without an email provider. Request one from **Email me a magic link**; the sign-in URL is shown in the UI and printed in the server log. Invite links are shown the same way when email cannot be sent.

If `RESEND_API_KEY` is set in `.dev.vars`, the app will try Resend and still keep a local fallback when sending fails.

## Schedule, RSVP, and attendance

1. Sign in as the demo coach and open **Riverside United U12**.
2. Open **Schedule**. The sample team already has a training session and a match. Soccer teams use **Training** and **Match** labels.
3. Coaches and owners can add a one-off event or a weekly series. A series needs an end date or an occurrence count (up to 52). Each date is stored separately so people can RSVP per occurrence.
4. Open an event to RSVP Yes / No / Maybe with an optional note. Parents RSVP for themselves. If a parent is linked to a player, they can also RSVP for that player from the same page.
5. Coaches can see who has not responded and use **Remind people who have not responded**. If email cannot be sent, the reminder is stored and shown as an in-app notice on the team schedule and event page.
6. Coaches mark attendance as Present, Absent, Late, or Excused. **Copy from RSVP** marks Yes as present and No as absent, and leaves Maybe and no-response unmarked.
7. Open a player from the roster and choose **Attendance** to see that player’s history.

Editing a single occurrence updates that date only. For a weekly series, coaches can also update the title, type, location, and notes for that date and later dates. Start and end times stay per occurrence. Cancelling a date cancels that occurrence only; later dates in the series stay scheduled.

Parents and players can view the schedule and RSVP. They cannot create or cancel events or mark attendance.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Migrate, seed if needed, start Vite + Worker on port 8787 |
| `npm run db:migrate` | Apply D1 migrations to the local database |
| `npm run db:seed` | Insert the demo coach, parent, sample team, and upcoming events if missing |
| `npm test` | Run auth, team-scoping, free-plan, event, RSVP, and attendance tests |
| `npm run typecheck` | Typecheck the UI, Worker, and config |
| `npm run build` | Production build of the SPA and Worker |

## Current coverage

- Email/password and magic-link auth with hashed passwords and a session cookie
- Roles: Owner, Coach/Manager, Parent, Player
- Team creation with sport, age group, and season
- Roster add/edit/remove, invite links, and parent-player links
- Schedule for practices/training, matches/games, and tournaments, including weekly series
- RSVP with counts, unanswered list, and in-app reminders
- Attendance marking, copy from RSVP, and per-player history
- Server-side team membership checks and a 3-team free cap

Messaging, calendar export, insights, notifications beyond in-app RSVP notices, PWA, and SEO pages come later.
