# 1stInning plan

Updated 1 January 2027.

This file is the working plan for the public site at [the1stinning.com](https://the1stinning.com). Current build status is also in [STATUS.md](STATUS.md).

## What 1stInning is today

1stInning is a free, phone-first app for a volunteer coach. A coach can create a team, keep an unlimited roster, invite families, post the week, collect Yes / No / Maybe, mark attendance, and send a team note. There are no ads. One account can own up to 3 teams.

The public site now includes a walkthrough at `/walkthrough`, questions at `/faq`, a blog at `/blog`, and coach guides at `/guides`. A signed-in coach also sees a short first-week guide on the teams page, a Team Home landing with the next session and one direct next action, and can bring existing data in with a CSV roster import and an `.ics` calendar import.

## What 1stInning does and what is still to come

A snapshot of the jobs a volunteer coach expects, what 1stInning covers today, and what is still on the roadmap.

| Job a coach expects | 1stInning now |
| --- | --- |
| Roster, schedule, RSVP, attendance | Yes, free, no roster cap |
| Team messages | Announcements and event comments |
| Push notifications | Live: opt-in browser push, with in-app notices and email as the fallback |
| SMS reminders | Phone is stored. No SMS yet. |
| Volunteer jobs | Not built yet (step 2) |
| Lineups | Not built yet (step 3) |
| Dues and who has paid | Not built yet (step 4) |
| Photo albums | Player photos only (step 6) |
| Live score and stats | Out of scope for the MVP |
| Native iOS and Android apps | Installable web app |
| Club, many teams, registration | One coach, up to 3 owned teams (step 8) |

1stInning leads with a free plan that stays useful: unlimited roster, free RSVP, no ads, sport-specific labels, and attendance with a weekly summary. The roadmap below fills the jobs that happen around the session: messaging, push, volunteer slots, lineups, and dues.

## Launch-readiness gaps (highest priority, before the pilot)

These come from coach feedback on tools in the same space and block a confident pilot with 3–5 volunteer coaches. They tighten the existing core loop (create team → invite families → post the week → collect RSVP → mark attendance → send a note) rather than add new modules. Do these before roadmap step 2. None of them is a new feature area such as stats, lineups, registration, payments, or club administration.

1. **Launch-trust basics and messaging.** One crisp homepage hero sentence that says who it is for and what it does. Surface the 3-team free limit before sign-up, including that archived teams do not count, and make switching between teams unambiguous. Keep the Help/Support, Privacy, and Terms pages (already live in the footer on every screen) clean, and add a simple "Report a problem" link in the footer and menu.

2. **Make schedule updates hard to miss.** Show an "Updated / Changed" badge when an event's time, date, or location changes, with the old value beside the new one, on Team Home and the event view. Make sure a schedule change reliably fires a notice across in-app, email (when configured), and Web Push (when configured). Keep a short production checklist for turning on the email provider and the VAPID keys.

3. **Bridge the unanswered families and low-friction joining.** On the "who has not responded" list, add a one-tap "Copy reminder message" that pre-fills the event details and a direct link so a coach can paste it into a text or chat app for families who ignore in-app notices. Set honest expectations in the helper copy. Audit the invite link → open on a phone browser → RSVP path so a parent can respond on a phone without installing the app.

4. **Tighten the coach's daily view (Team Home).** Confirm Team Home shows, at a glance and without extra clicks, the next event, the RSVP summary counts, a direct attendance/next action, and the latest team note or announcement. Also audit the end-to-end core-loop handoff (create team → add/invite families → post the week → collect RSVPs → mark attendance → send a note) so each completed step clearly points to the next without dead ends.

5. **Real-device and pilot checklist.** Keep a short test script for the first-use flow on a real phone browser (incognito, app not installed) and for watching 3–5 volunteer coaches run the full core loop.

## Execution plan

Build in this order after the launch-readiness gaps above. Each step should be usable on a phone before the next one starts. Do not start club billing, live scoring, or native store apps until the weekly coach workflow is complete.

1. **Push notifications.** Done and live. A signed-in member opts in to browser push per device from the Notices page. Announcements, new and cancelled events, and RSVP reminders send a push when a subscription exists. Email and in-app notices stay as the fallback. On iPhone, the person adds the app to the Home Screen first. This was the largest gap families felt every week. It is turned on for the live site: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` are set in Cloudflare.

2. **Volunteer slots on an event.** Next up. The coach adds jobs such as snacks, driver, or scorebook. A parent claims one. The event page shows what is still open. This removes a separate group-chat thread.

3. **Simple lineup.** After RSVP, the coach marks who is available and saves a starting lineup or batting order for that event. Families can view it. Keep it manual; do not build automated lineup recommendations yet.

4. **Dues ledger, without card processing.** The coach records a fee, marks who paid by cash or transfer, and sees who still owes. Online card collection comes later, and only with a clear fee. Payment processing was previously left out of the MVP; a ledger is the smaller first step coaches ask for.

5. **Team chat.** Keep announcements. Add a team thread with replies, and keep coach notes separate from family chat. Moderate so a youth team does not become an open message board.

6. **Team and event photos.** A coach can add a few photos after a match. Members can view them. Keep player contact details private, as they are now.

7. **SMS only after email and push are reliable.** Text costs money per message and needs consent. Offer it as an optional paid extra, not as a surprise cost on the free plan.

8. **Club view, later.** One manager sees several teams, shared venues, and a season calendar. Do this after single-team coaches stay for a full season.

Leave live scoring, video, and league websites out until a sport-specific audience asks for them. Those are well-served elsewhere, especially for baseball and softball families, and are not where 1stInning competes.

## Search

Technical search work that is in place or shipping with this update:

- Public pages have their own title, description, and canonical URL on `https://the1stinning.com`.
- The sitemap lists the homepage, walkthrough, questions, feature pages, sport pages, the blog, and the coach guides.
- Public HTML is prerendered so a crawler can read the heading and the main text without running the app.
- Structured data covers the app, the walkthrough steps, and the questions.
- HTTP visits redirect to HTTPS.

Ranking still depends on work outside the code:

- Add `the1stinning.com` in Google Search Console and submit `https://the1stinning.com/sitemap.xml`.
- Keep public pages crawlable. Bot Fight Mode is on for the Cloudflare zone. Verified Google crawlers are normally allowed, but a challenge page would hide the site. If Search Console reports fetch errors, lower that protection for the public pages.
- Publish useful pages over the season: one page per sport already exists, and the coach guides “free RSVP for coaches” and “attendance for volunteer coaches” are now written at `/guides`, alongside three blog posts at `/blog`. Keep adding a page only when it says something the walkthrough does not.
- Earn links from real coaches, club newsletters, and local league pages. A new domain does not reach the top of Google from tags alone.

## Marketing for the widest reach

The people who can use this today are volunteer coaches, team managers, and the parents on those teams. The widest useful market is youth and amateur teams that already chase RSVP in a group chat, across soccer, cricket, basketball, baseball, softball, hockey, volleyball, rugby, American football, lacrosse, tennis, and netball.

Do the marketing in this order. The product has to explain itself before paid reach is worth buying.

1. **Make the first visit obvious.** Send every new coach to `/walkthrough`. The homepage, the footer, and the first-week guide already point there.

2. **Give each coach a sentence to forward.** The walkthrough includes a note to send with the invite. A parent who understands the invite brings the rest of the team in.

3. **Ask for the search the coach already types.** Use the sport pages and the feature pages (free RSVP, weekly schedule). After Search Console is connected, watch which sport queries appear and improve those pages first.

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
- With push notifications live, the next build starts with volunteer slots, then a simple lineup.
