export type WalkthroughStep = {
  id: string;
  title: string;
  who: string;
  see: string;
  doThis: string;
  next: string;
  image: string;
  mobileImage: string;
  imageAlt: string;
};

export const walkthroughSteps: WalkthroughStep[] = [
  {
    id: "account",
    title: "Create the coach account",
    who: "The coach or team manager starts here.",
    see: "The sign-up form asks for a name, email, and a password of at least 10 characters with a letter and a number.",
    doThis: "Open Create free team, submit the form, then open the confirmation email and confirm the account.",
    next: "After confirmation, the app opens Create a team.",
    image: "/walkthrough/account.webp",
    mobileImage: "/walkthrough/account-mobile.webp",
    imageAlt: "The create account screen with name, email, and password fields",
  },
  {
    id: "team",
    title: "Create the team",
    who: "The coach who will run the season.",
    see: "The form asks for the team name, sport, age group, and season. The photo above the form changes with the sport.",
    doThis: "Enter the squad name, pick the sport, and save. The team home then shows Roster, Schedule, Messages, and Insights.",
    next: "Open Roster and add the first player.",
    image: "/walkthrough/team.webp",
    mobileImage: "/walkthrough/team-mobile.webp",
    imageAlt: "The create team form with team name, sport, age group, and season",
  },
  {
    id: "roster",
    title: "Add players, photos, and contacts",
    who: "The coach or owner. Players and parents can view the roster after they join.",
    see: "Each player can have a photo, jersey number, position, email, phone, address, and guardian contact. Two players with the same name are easier to tell apart when a photo is saved.",
    doThis: "Tap Add player, fill in the name, and add a photo and the parent email if you have them.",
    next: "Send an invite link so a parent can join.",
    image: "/walkthrough/roster.webp",
    mobileImage: "/walkthrough/roster-mobile.webp",
    imageAlt: "A sample roster with player names, numbers, and an Add player button",
  },
  {
    id: "invite",
    title: "Invite families",
    who: "The coach sends the link. The parent or player opens it.",
    see: "Roster has an invite form. Choose parent, player, or coach. You can also email the invite if you enter an address.",
    doThis: "Create the link and send it in the team chat or by email. The person opens the link, signs in or creates an account, and joins that team.",
    next: "Post the first training session or match.",
    image: "/walkthrough/invite.webp",
    mobileImage: "/walkthrough/invite-mobile.webp",
    imageAlt: "The invite form with a role, optional email, and Create invite",
  },
  {
    id: "schedule",
    title: "Post the week",
    who: "The coach or owner adds dates. Everyone on the team can see them.",
    see: "Schedule lists upcoming sessions. Soccer and cricket use Training and Match. Basketball and hockey use Practice and Game.",
    doThis: "Tap Add event, set the time and place, and save. A weekly series can repeat the same session.",
    next: "Families answer Yes, No, or Maybe.",
    image: "/walkthrough/schedule.webp",
    mobileImage: "/walkthrough/schedule-mobile.webp",
    imageAlt: "A sample schedule with a training session, a match, and Add event",
  },
  {
    id: "rsvp",
    title: "Collect who is coming",
    who: "A player, or a parent linked to that player, answers. The coach sees the count.",
    see: "The event page shows Yes, No, and Maybe, plus who has not replied. The coach can send a reminder.",
    doThis: "Open the event from Schedule and tap the answer. A linked parent answers for the player.",
    next: "After the session, mark who actually attended.",
    image: "/walkthrough/rsvp.webp",
    mobileImage: "/walkthrough/rsvp-mobile.webp",
    imageAlt: "An event page with Yes, No, and Maybe buttons",
  },
  {
    id: "attendance",
    title: "Mark attendance on the sideline",
    who: "The coach or owner.",
    see: "Attendance uses Present, Absent, Late, or Excused. The coach can copy the Yes and No answers across, then correct them.",
    doThis: "Open the event after the session and mark each player. Open a player later to see the season history.",
    next: "Use Messages when the plan changes.",
    image: "/walkthrough/attendance.webp",
    mobileImage: "/walkthrough/attendance-mobile.webp",
    imageAlt: "Attendance buttons for Present, Absent, Late, and Excused",
  },
  {
    id: "messages",
    title: "Send the team note",
    who: "Coaches and owners post. Members read the note in the app and by email when an address is saved.",
    see: "Messages holds announcements such as a field change or a new start time. Notices in the header show unread items.",
    doThis: "Open Messages, write the note, and post it. Players without an account can still be emailed if their roster email is saved.",
    next: "Check Insights after a few sessions.",
    image: "/walkthrough/messages.webp",
    mobileImage: "/walkthrough/messages-mobile.webp",
    imageAlt: "The messages screen with a form to post an announcement",
  },
  {
    id: "insights",
    title: "Read the weekly picture",
    who: "The coach or owner.",
    see: "Insights shows attendance rate, who has attended matches most and least, and a short weekly summary.",
    doThis: "Open Insights after attendance is marked. Export the roster or attendance CSV if a league asks for a list.",
    next: "The same steps work for the next week of the season.",
    image: "/walkthrough/insights.webp",
    mobileImage: "/walkthrough/insights-mobile.webp",
    imageAlt: "The insights screen with a weekly note and attendance rates",
  },
];

export const familySteps = [
  {
    title: "Open the invite",
    body: "The coach sends a link. Open it on your phone, then sign in or create an account. The link joins you to that team only.",
  },
  {
    title: "Answer for the next date",
    body: "Open Schedule, tap the training session or match, and choose Yes, No, or Maybe. A parent linked to a player answers for that player.",
  },
  {
    title: "Read the team note",
    body: "A field change or a new start time appears in Messages and in Notices. If the coach saved your email, the same note can arrive by email.",
  },
];

export const walkthroughMeta = {
  title: "How 1stInning works: a coach walkthrough | 1stInning",
  description:
    "A step-by-step walkthrough of 1stInning. Create a team, add the roster, invite families, collect RSVP, and mark attendance.",
  heading: "See how a coach runs the week",
  lead: "Nine short steps, from the first account to the weekly attendance summary. Each step shows the screen, what to tap, and what happens next. The pictures are a sample team.",
};
