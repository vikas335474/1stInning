import { blogPosts } from "./blog";

export type MarketingCopy = {
  title: string;
  description: string;
  heading: string;
  lead: string;
  points: { title: string; body: string }[];
};

export const features: Record<string, MarketingCopy> = {
  "free-rsvp": {
    title: "Free RSVP for volunteer coaches | 1stInning",
    description: "Free, unlimited RSVP for sports teams. Unlimited roster, no caps, and no ads.",
    heading: "Free RSVP that never moves to a paid plan",
    lead: "Volunteer coaches need a roster, a schedule, and a yes or no from families. 1stInning covers that without charging for availability.",
    points: [
      {
        title: "RSVP stays free",
        body: "Parents can answer Yes, No, or Maybe. Coaches see who has not replied and can send a reminder.",
      },
      {
        title: "Unlimited roster",
        body: "Add every player and guardian. Invite links work for coaches, parents, and players.",
      },
      {
        title: "No ads",
        body: "The free plan is for running the team, not for showing ads between the schedule and the roster.",
      },
    ],
  },
  "weekly-schedule": {
    title: "Weekly schedule and attendance for teams | 1stInning",
    description: "A free sports team app built around the weekly schedule: RSVP, attendance, and team messages.",
    heading: "Built around your weekly schedule",
    lead: "If the job is to get families to practice and matches, 1stInning keeps the workflow short: create the date, collect RSVPs, mark attendance.",
    points: [
      {
        title: "Sport labels stay familiar",
        body: "Soccer and cricket teams see Training and Match. Basketball and hockey teams see Practice and Game.",
      },
      {
        title: "Attendance after the session",
        body: "Mark Present, Absent, Late, or Excused, or copy Yes and No answers from RSVP.",
      },
      {
        title: "Calendar export",
        body: "Download the team schedule or share a subscribe link that a family can add to Google Calendar.",
      },
    ],
  },
};

export const guides: Record<string, MarketingCopy> = {
  "free-rsvp-for-coaches": {
    title: "Free RSVP for coaches | 1stInning",
    description:
      "Collect Yes, No, and Maybe from families for free. See who has not replied and send one reminder, with no paid RSVP plan and no ads.",
    heading: "Free RSVP for volunteer coaches",
    lead: "Post an event and families answer Yes, No, or Maybe from a phone. You see the count and exactly who has not replied, without paying for availability or putting an ad between the schedule and the roster.",
    points: [
      {
        title: "Yes, No, or Maybe",
        body: "Every family gets the same three choices on the event. A linked guardian can answer for a player, so a parent replies for their child.",
      },
      {
        title: "See who is missing",
        body: "The event shows who has not answered yet, so you chase three names instead of re-reading a group chat.",
      },
      {
        title: "One reminder, in the app",
        body: "Send a single RSVP reminder to the people still open. It appears in the app and as a notice, not as another chat message.",
      },
    ],
  },
  "attendance-for-volunteer-coaches": {
    title: "Attendance for volunteer coaches | 1stInning",
    description:
      "Free attendance tracking for youth and amateur teams. Mark Present, Absent, Late, or Excused after each session and read a weekly summary.",
    heading: "Attendance tracking for volunteer coaches",
    lead: "After each session, mark who was there in a few taps. You get a weekly summary and a season history for every player, with no spreadsheet to maintain and nothing to unlock on a paid tier.",
    points: [
      {
        title: "Present, Absent, Late, Excused",
        body: "Four states keep it light enough to do every week, and detailed enough to be useful when a parent or league asks.",
      },
      {
        title: "Copy from RSVP",
        body: "Already collected RSVPs for the event? Copy the Yes and No answers over and change only the few that differ.",
      },
      {
        title: "Weekly summary and history",
        body: "See the week at a glance on Insights, or open a single player to read their attendance across the season.",
      },
    ],
  },
};

export const comparisonRows = [
  { feature: "RSVP", value: "Included on the free plan" },
  { feature: "Roster", value: "Unlimited players and guardians" },
  { feature: "Ads", value: "None on the free plan" },
  { feature: "Teams an account can own", value: "Up to 3" },
  { feature: "Attendance and weekly summary", value: "Included" },
  { feature: "Price for the free plan", value: "$0" },
] as const;

export const sports: Record<string, MarketingCopy> = {
  soccer: {
    title: "Free soccer team app for coaches | 1stInning",
    description: "Manage a soccer team with free RSVP, training and match labels, roster, and attendance.",
    heading: "Soccer team management without a paid RSVP plan",
    lead: "Create the squad, post Tuesday training and Saturday matches, and see who is coming before you leave for the pitch.",
    points: [
      { title: "Training and Match", body: "Soccer teams use Training and Match labels on the schedule and in attendance history." },
      { title: "Parents RSVP for a player", body: "Link a guardian to a player so the parent can answer for that child." },
      { title: "Sideline attendance", body: "Mark who trained, then check the weekly summary on Insights." },
    ],
  },
  cricket: {
    title: "Free cricket team app for coaches | 1stInning",
    description: "Run a cricket team with free RSVP, nets and match scheduling, roster, and attendance.",
    heading: "Cricket nets and matches on one free schedule",
    lead: "Keep the squad list current, collect availability for nets and matches, and record who actually turned up.",
    points: [
      { title: "Training and Match labels", body: "Cricket teams use the same match-sport labels as soccer, so the schedule reads the way coaches already talk." },
      { title: "Weekly series", body: "Add a weekly nets session with an end date or a set number of weeks." },
      { title: "Reminders", body: "If someone has not replied, coaches can send an RSVP reminder that also appears in the app." },
    ],
  },
  basketball: {
    title: "Free basketball team app for coaches | 1stInning",
    description: "Manage a basketball team with free RSVP, practice and game scheduling, and attendance.",
    heading: "Basketball practices and games, with free RSVP",
    lead: "Post the week’s practices, see the Yes count, and mark attendance after the session.",
    points: [
      { title: "Practice and Game", body: "Basketball teams see Practice and Game labels instead of training and match." },
      { title: "Unlimited roster", body: "A full squad and every guardian stay on the free plan." },
      { title: "Team announcements", body: "Post a gym change or tip-off time. Members get an in-app notice." },
    ],
  },
  baseball: {
    title: "Free baseball team app for coaches | 1stInning",
    description: "Manage a baseball team with free RSVP, practice and game scheduling, roster, and attendance.",
    heading: "Baseball team logistics without paying for RSVPs",
    lead: "Share the practice plan, collect availability, and keep a simple attendance history for the season.",
    points: [
      { title: "Practice and Game labels", body: "The schedule uses Practice and Game, which matches how most baseball teams talk." },
      { title: "Invite families", body: "Send an invite link so a parent can join and RSVP from a phone." },
      { title: "CSV export", body: "Coaches can export the roster and attendance when a league asks for a list." },
    ],
  },
  softball: {
    title: "Free softball team app for coaches | 1stInning",
    description: "Manage a softball team with free RSVP, practice and game scheduling, roster, and attendance.",
    heading: "Softball practices and games with free RSVP",
    lead: "Keep the lineup planning simple: post the week, collect availability, and record who was there.",
    points: [
      { title: "Practice and Game", body: "Softball teams see Practice and Game on the schedule and in attendance history." },
      { title: "Parent RSVP", body: "A linked guardian can answer for a player from the event page." },
      { title: "Season history", body: "Open a player to see recorded attendance across the season." },
    ],
  },
  hockey: {
    title: "Free hockey team app for coaches | 1stInning",
    description: "Manage a hockey team with free RSVP, ice times, roster, and attendance.",
    heading: "Hockey ice times and games on a free team app",
    lead: "Put practices and games on the schedule, collect RSVPs, and see who missed the last sessions.",
    points: [
      { title: "Practice and Game", body: "Hockey teams use Practice and Game labels on every event." },
      { title: "Offline schedule", body: "After you open the schedule, the app can show the last saved schedule and RSVP when the rink has no signal." },
      { title: "Calendar subscribe", body: "Families can add the team feed to their own calendar." },
    ],
  },
  volleyball: {
    title: "Free volleyball team app for coaches | 1stInning",
    description: "Manage a volleyball team with free RSVP, practice and match scheduling, and attendance.",
    heading: "Volleyball practices and matches with free RSVP",
    lead: "Keep the roster, the weekly practices, and the match list in one place parents can open on a phone.",
    points: [
      { title: "Practice and Game labels", body: "Volleyball teams see Practice and Game on the schedule." },
      { title: "Who has not replied", body: "Coaches see unanswered players and can remind them before the session." },
      { title: "Free plan", body: "Roster size and events stay unlimited. An account can own up to 3 teams." },
    ],
  },
  rugby: {
    title: "Free rugby team app for coaches | 1stInning",
    description: "Manage a rugby team with free RSVP, training and match scheduling, roster, and attendance.",
    heading: "Rugby training and matches on one free schedule",
    lead: "Post training and match dates, see who is available, and keep attendance for the squad.",
    points: [
      { title: "Training and Match", body: "Rugby teams use Training and Match labels." },
      { title: "Weekly series", body: "Add a weekly training session with an end date or a set number of weeks." },
      { title: "Reminders", body: "Coaches can remind people who have not answered yet." },
    ],
  },
  "american-football": {
    title: "Free American football team app for coaches | 1stInning",
    description: "Manage an American football team with free RSVP, practice and game scheduling, and attendance.",
    heading: "American football practices and games with free RSVP",
    lead: "Share the practice plan, collect availability, and mark who made it to the session.",
    points: [
      { title: "Practice and Game", body: "American football teams see Practice and Game labels." },
      { title: "Unlimited roster", body: "The free plan does not cap roster size." },
      { title: "Calendar export", body: "Download the schedule or share a team subscribe link." },
    ],
  },
  lacrosse: {
    title: "Free lacrosse team app for coaches | 1stInning",
    description: "Manage a lacrosse team with free RSVP, practice and game scheduling, roster, and attendance.",
    heading: "Lacrosse practices and games with free RSVP",
    lead: "Keep families on the same schedule, from the weekly practice to the next game.",
    points: [
      { title: "Practice and Game", body: "Lacrosse teams see Practice and Game on every event." },
      { title: "Who has not replied", body: "Coaches can see unanswered players before the session." },
      { title: "Attendance history", body: "Record who attended, then check the weekly summary." },
    ],
  },
  tennis: {
    title: "Free tennis team app for coaches | 1stInning",
    description: "Manage a tennis team with free RSVP, practice and match scheduling, and attendance.",
    heading: "Tennis practices and matches with free RSVP",
    lead: "Post court times, collect availability, and keep a simple record of who trained.",
    points: [
      { title: "Practice and Match", body: "Tennis teams see Practice and Match labels." },
      { title: "Invite players and parents", body: "Send an invite link so people can join from a phone." },
      { title: "Free plan", body: "RSVP, roster, and the schedule stay on the free plan." },
    ],
  },
  netball: {
    title: "Free netball team app for coaches | 1stInning",
    description: "Manage a netball team with free RSVP, training and match scheduling, and attendance.",
    heading: "Netball training and matches with free RSVP",
    lead: "Keep the squad list current, collect availability, and see who trained last week.",
    points: [
      { title: "Training and Match", body: "Netball teams use Training and Match labels." },
      { title: "Parent RSVP", body: "A linked guardian can answer for a player." },
      { title: "No ads", body: "The free plan stays ad-free." },
    ],
  },
};

export const guideLinks = [
  ["free-rsvp-for-coaches", "Free RSVP for coaches"],
  ["attendance-for-volunteer-coaches", "Attendance tracking"],
] as const;

export const sportLinks = [
  ["soccer", "Soccer"],
  ["cricket", "Cricket"],
  ["basketball", "Basketball"],
  ["baseball", "Baseball"],
  ["softball", "Softball"],
  ["hockey", "Hockey"],
  ["volleyball", "Volleyball"],
  ["rugby", "Rugby"],
  ["american-football", "American football"],
  ["lacrosse", "Lacrosse"],
  ["tennis", "Tennis"],
  ["netball", "Netball"],
] as const;

export const homeMeta = {
  title: "Free sports team app for coaches | 1stInning",
  description:
    "Free team management for volunteer coaches. Unlimited roster, schedule, RSVP, and attendance. No ads.",
};

export function publicPaths(): string[] {
  return [
    "/",
    "/walkthrough",
    "/faq",
    "/privacy",
    "/terms",
    "/support",
    "/blog",
    ...blogPosts.map((post) => `/blog/${post.slug}`),
    ...Object.keys(guides).map((slug) => `/guides/${slug}`),
    ...Object.keys(features).map((slug) => `/features/${slug}`),
    ...Object.keys(sports).map((slug) => `/sports/${slug}`),
  ];
}
