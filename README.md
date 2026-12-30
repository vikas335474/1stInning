# 1stInning

Mobile-first team management for volunteer coaches, managers, and parents. This repository is the Milestone 1 slice: accounts, teams, roster, and invites.

Free plan: unlimited roster, ad-free, up to 3 owned teams per account.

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

### Demo login

- Email: `coach@1stinning.local`
- Password: `HarborPitch-12`
- Sample team: Riverside United U12

Magic links work without an email provider. Request one from **Email me a magic link**; the sign-in URL is shown in the UI and printed in the server log. Invite links are shown the same way when email cannot be sent.

If `RESEND_API_KEY` is set in `.dev.vars`, the app will try Resend and still keep a local fallback when sending fails.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Migrate, seed if needed, start Vite + Worker on port 8787 |
| `npm run db:migrate` | Apply D1 migrations to the local database |
| `npm run db:seed` | Insert the demo coach and sample team if missing |
| `npm test` | Run auth, team-scoping, and free-plan limit tests |
| `npm run typecheck` | Typecheck the UI, Worker, and config |
| `npm run build` | Production build of the SPA and Worker |

## Milestone 1 coverage

- Email/password and magic-link auth with hashed passwords and a session cookie
- Roles: Owner, Coach/Manager, Parent, Player
- Team creation with sport, age group, and season
- Roster add/edit/remove and invite links
- Server-side team membership checks and a 3-team free cap
- Schema stubs for events, RSVPs, attendance, messages, usage metrics, and feature flags

Schedule, RSVP, attendance, messaging, insights, PWA, and SEO pages are out of scope for this milestone.
