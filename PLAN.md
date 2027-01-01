# 1stInning plan

Updated 1 January 2027.

This file is the working plan for the public site at [the1stinning.com](https://the1stinning.com). Current build status is also in [STATUS.md](STATUS.md).

## What 1stInning is today

1stInning is a free, phone-first app for a volunteer coach. A coach can create a team, keep an unlimited roster, invite families, post the week, collect Yes / No / Maybe, mark attendance, and send a team note. There are no ads. One account can own up to 3 teams.

The public site now includes a walkthrough at `/walkthrough` and questions at `/faq`. A signed-in coach also sees a short first-week guide on the teams page and on the team home.

## What competitors already offer

Checked against public product and pricing pages for TeamSnap, Spond, Heja, GameChanger, BenchApp, TeamCaddy, and Campion, as described in late 2026 reviews. Plans change, so treat prices as a snapshot.

| Job a coach expects | 1stInning now | Common competitor offer |
| --- | --- | --- |
| Roster, schedule, RSVP, attendance | Yes, free, no roster cap | TeamSnap puts RSVP and larger rosters on paid plans. Spond, Heja, and BenchApp include the basics free. |
| Team chat and private messages | Announcements and event comments | Team chat is standard on Spond, Heja, GameChanger, and BenchApp. |
| Push notifications | In-app notices and email | Native apps send push by default. |
| SMS reminders | Phone is stored. No SMS. | Paid plans on BenchApp and TeamCaddy send text RSVP and reminders. |
| Volunteer jobs | Not built | Spond, BenchApp, TeamCaddy, and Campion let a parent claim snacks, driving, or the scorebook. |
| Lineups | Not built | GameChanger, TeamCaddy, and BenchApp help a coach set who plays. |
| Dues and who has paid | Not built | Spond, TeamSnap, BenchApp, and Campion track fees. Online collection usually takes a card fee. |
| Photo albums | Player photos only | Heja and TeamCaddy share team files or photos. |
| Live score and stats | Out of scope for the MVP | GameChanger is built around scoring, especially baseball and softball. |
| Native iOS and Android apps | Installable web app | Most families already have a store app from another team. |
| Club, many teams, registration | One coach, up to 3 owned teams | TeamSnap ONE, Spond Club, and TeamLinkt sell the club layer. |

1stInning is ahead where the free plan stays useful: unlimited roster, free RSVP, no ads, sport-specific labels, and attendance with a weekly summary. It is behind on the jobs that happen around the session: chat, push, volunteer slots, lineups, and dues.

## Execution plan

Build in this order. Each step should be usable on a phone before the next one starts. Do not start club billing, live scoring, or native store apps until the weekly coach workflow is complete.

1. **Push notifications.** Done. A signed-in member opts in to browser push per device from the Notices page. Announcements, new and cancelled events, and RSVP reminders send a push when a subscription exists. Email and in-app notices stay as the fallback. On iPhone, the person adds the app to the Home Screen first. This was the largest gap families felt every week. Turn it on for the live site by setting `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`.

2. **Volunteer slots on an event.** The coach adds jobs such as snacks, driver, or scorebook. A parent claims one. The event page shows what is still open. This removes a separate group-chat thread and matches what Spond and BenchApp already do.

3. **Simple lineup.** After RSVP, the coach marks who is available and saves a starting lineup or batting order for that event. Families can view it. Keep it manual. Do not build GameChanger-style recommendations yet.

4. **Dues ledger, without card processing.** The coach records a fee, marks who paid by cash or transfer, and sees who still owes. Online card collection comes later, and only with a clear fee. Payment processing was previously left out of the MVP; a ledger is the smaller first step coaches ask for.

5. **Team chat.** Keep announcements. Add a team thread with replies, and keep coach notes separate from family chat. Moderate so a youth team does not become an open message board.

6. **Team and event photos.** A coach can add a few photos after a match. Members can view them. Keep player contact details private, as they are now.

7. **SMS only after email and push are reliable.** Text costs money per message and needs consent. Offer it as an optional paid extra, not as a surprise cost on the free plan.

8. **Club view, later.** One manager sees several teams, shared venues, and a season calendar. Do this after single-team coaches stay for a full season.

Leave live scoring, video, and league websites out until a sport-specific audience asks for them. GameChanger already owns that job for many baseball and softball families.

## Search

Technical search work that is in place or shipping with this update:

- Public pages have their own title, description, and canonical URL on `https://the1stinning.com`.
- The sitemap lists the homepage, walkthrough, questions, comparison pages, and sport pages.
- Public HTML is prerendered so a crawler can read the heading and the main text without running the app.
- Structured data covers the app, the walkthrough steps, and the questions.
- HTTP visits redirect to HTTPS.

Ranking still depends on work outside the code:

- Add `the1stinning.com` in Google Search Console and submit `https://the1stinning.com/sitemap.xml`.
- Keep public pages crawlable. Bot Fight Mode is on for the Cloudflare zone. Verified Google crawlers are normally allowed, but a challenge page would hide the site. If Search Console reports fetch errors, lower that protection for the public pages.
- Publish useful pages over the season: one page per sport already exists. Next, write short pages for “free RSVP for coaches” and “attendance for volunteer coaches” only when they say something the walkthrough does not.
- Earn links from real coaches, club newsletters, and local league pages. A new domain does not reach the top of Google from tags alone.

## Marketing for the widest reach

The people who can use this today are volunteer coaches, team managers, and the parents on those teams. The widest useful market is youth and amateur teams that already chase RSVP in a group chat, across soccer, cricket, basketball, baseball, softball, hockey, volleyball, rugby, American football, lacrosse, tennis, and netball.

Do the marketing in this order. The product has to explain itself before paid reach is worth buying.

1. **Make the first visit obvious.** Send every new coach to `/walkthrough`. The homepage, the footer, and the first-week guide already point there.

2. **Give each coach a sentence to forward.** The walkthrough includes a note to send with the invite. A parent who understands the invite brings the rest of the team in.

3. **Ask for the search the coach already types.** Use the sport pages and the TeamSnap and Spond comparison pages. After Search Console is connected, watch which sport queries appear and improve those pages first.

4. **Go where coaches already gather.** Post a short walkthrough, not a feature list, in local coach groups, club WhatsApp or Facebook groups, and league newsletters. Offer to set up one team live. One working team is worth more than a broad ad.

5. **Cover the sports the site already names.** Cricket and soccer coaches are a clear fit because the schedule says Training and Match. Basketball and hockey coaches see Practice and Game. Do not advertise a sport page until that page is accurate.

6. **Use email only with people who asked.** Confirmation and team notices already send from `1stInning <admin@the1stinning.com>`. Do not buy lists.

7. **Add a public story only after a real team finishes a month.** A short note from that coach, with permission, is the proof a new volunteer coach will trust.

8. **Paid ads come last, and only on the free-plan promise.** A small search campaign on “free team app for coaches” and the main sport names is enough to test. Stop any ad that brings sign-ups who never post a first event.

What not to do yet: app-store launch, influencer campaigns, club sales, and ads that promise chat, payments, or live scores. Those promises are not true on the current product.

## How to tell this is working

- A new coach can open the walkthrough and create a team without asking what a screen is for.
- Search Console shows the homepage, walkthrough, and sport pages as indexed.
- A team posts an event and at least one family answers in the app.
- The next build starts with push notifications, then volunteer slots.
