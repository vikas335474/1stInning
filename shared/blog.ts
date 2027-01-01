export type BlogSection = {
  heading?: string;
  paragraphs: string[];
};

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  heading: string;
  lead: string;
  date: string;
  updated?: string;
  author: string;
  readMinutes: number;
  sections: BlogSection[];
};

export const blogMeta = {
  title: "The 1stInning blog for volunteer coaches | 1stInning",
  description:
    "Short, practical notes for volunteer coaches: collecting RSVPs, tracking attendance, and running a youth team from a phone.",
  heading: "Notes for volunteer coaches",
  lead: "Short, practical posts on running a youth or amateur team: collecting RSVPs, tracking attendance, and keeping families in the loop without a paid plan or ads.",
};

export const blogPosts: BlogPost[] = [
  {
    slug: "collect-rsvps-without-a-group-chat",
    title: "How to collect team RSVPs without a group chat | 1stInning",
    description:
      "A group chat buries the one answer a coach needs. Here is how to collect Yes, No, and Maybe in one place and see who has not replied.",
    heading: "How to collect team RSVPs without a group chat",
    lead: "A group chat is where an RSVP goes to get lost. Twenty messages about snacks, then the one reply you needed scrolls away. Here is a calmer way to find out who is coming.",
    date: "2026-11-10",
    author: "The 1stInning team",
    readMinutes: 4,
    sections: [
      {
        heading: "Why the group chat fails at RSVP",
        paragraphs: [
          "A chat is built for conversation, not for counting. When you ask \"who is in for Saturday?\", the answers arrive mixed in with questions, thumbs-up emoji, and a photo from last week. There is no list, so you re-read the whole thread and still end up guessing.",
          "It is also easy for a parent to mean well and forget. A message has no state. It cannot remember that someone has not answered yet, so nothing nudges them.",
        ],
      },
      {
        heading: "Ask the question once, in one place",
        paragraphs: [
          "Post the event with a date, a time, and a place. Each family gets the same three choices: Yes, No, or Maybe. Their answer is attached to the event, not buried in a feed, so you open one screen and read the count.",
          "A linked guardian can answer for a player, so a parent replies for their child without needing the child's phone.",
        ],
      },
      {
        heading: "See who has not replied, then send one reminder",
        paragraphs: [
          "The part that saves a coach the most time is the list of people who have not answered. Instead of chasing the whole team, you see the three or four names still open and send a single reminder to them.",
          "The reminder shows up in the app, so it does not add another message to the group chat that everyone else has to scroll past.",
        ],
      },
      {
        heading: "Keep the chat for chat",
        paragraphs: [
          "You do not have to give up the group chat. Keep it for the friendly stuff. Move the one question that needs a clean answer, who is coming, onto its own event, and the thread gets quieter on its own.",
          "1stInning does this on the free plan, with an unlimited roster and no ads. You can post an event and collect RSVPs in a few minutes.",
        ],
      },
    ],
  },
  {
    slug: "first-week-coaching-a-volunteer-team",
    title: "Your first week coaching a volunteer team | 1stInning",
    description:
      "New to coaching a youth or amateur team? A short checklist for the first week: roster, the first event, invites, and one clear note to families.",
    heading: "Your first week coaching a volunteer team",
    lead: "Most volunteer coaches are parents who said yes. You do not need a system that takes a weekend to learn. Here is what actually matters in the first week.",
    date: "2026-12-01",
    author: "The 1stInning team",
    readMinutes: 5,
    sections: [
      {
        heading: "Day one: get the roster down",
        paragraphs: [
          "Start with names. Add every player, and add a guardian for each one so you have a way to reach a family. You do not need every detail on the first day; a name and one contact is enough to begin.",
          "An unlimited roster means you are not deciding who to leave off because of a plan limit. Put everyone in.",
        ],
      },
      {
        heading: "Post the first event, even if it is rough",
        paragraphs: [
          "Pick the next practice or match and post it with a date, a time, and a place. This is the thing families actually want from you in week one: where to be and when.",
          "If your sessions repeat, add a weekly series with an end date or a set number of weeks so you are not re-typing the same practice every Sunday.",
        ],
      },
      {
        heading: "Send the invite with one sentence",
        paragraphs: [
          "Share the invite link and add a single line: what it is and what you need them to do. \"This is our team page. Tap the link, then answer Yes or No for Saturday.\" A parent who understands the first tap brings the rest of the family in.",
          "Coaches, parents, and players can each join from the same link on a phone.",
        ],
      },
      {
        heading: "Mark attendance once, and let it build",
        paragraphs: [
          "After the first session, mark who was there. It takes a minute and it starts a history you will be glad to have by mid-season when someone asks how often a player has come.",
          "That is the whole first week: a roster, one event, an invite, and one round of attendance. Everything else can wait.",
        ],
      },
    ],
  },
  {
    slug: "track-attendance-youth-sports",
    title: "A simple way to track attendance for youth sports | 1stInning",
    description:
      "Free attendance tracking for volunteer coaches. Mark Present, Absent, Late, or Excused after each session and read a weekly summary, with no spreadsheet.",
    heading: "A simple way to track attendance for youth sports",
    lead: "You do not need a spreadsheet to know who is showing up. A few taps after each session gives you a record you can trust for the whole season.",
    date: "2027-01-01",
    author: "The 1stInning team",
    readMinutes: 4,
    sections: [
      {
        heading: "Why attendance is worth the minute",
        paragraphs: [
          "Attendance answers the quiet questions a season raises. Who has missed the last three practices? Is the Tuesday slot working? Which players should get a gentle check-in from a parent? You cannot answer those from memory after ten weeks.",
          "It also protects you. When a league or a parent asks about playing time, a plain record of who trained is fairer than a guess.",
        ],
      },
      {
        heading: "Four states, not a gradebook",
        paragraphs: [
          "Keep it light. For each player, mark Present, Absent, Late, or Excused. That is enough detail to be useful and little enough that you will actually do it each week.",
          "If you already collected RSVPs for the event, you can copy the Yes and No answers over as a starting point and only change the handful that differ.",
        ],
      },
      {
        heading: "Read the weekly summary",
        paragraphs: [
          "The point of marking attendance is the summary you get back. Open Insights to see the week at a glance, or open a single player to see their season history.",
          "Patterns show up fast: a player who is always late, a session with thin numbers, a family that may need a nudge.",
        ],
      },
      {
        heading: "Free, on a phone, no spreadsheet",
        paragraphs: [
          "All of this is on the free plan, on the phone you already carry to the field. There is no export to maintain and no paid tier to unlock the feature.",
          "Post your events, collect RSVPs, and mark who came. The record builds itself.",
        ],
      },
    ],
  },
];

export function blogPostBySlug(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}
