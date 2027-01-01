// Plain-language trust pages for families and coaches. The contact address and
// operating details below are defaults the site owner should review.

export const TRUST_CONTACT_EMAIL = "admin@the1stinning.com";

export type LegalSection = {
  heading: string;
  body: string[];
};

export type LegalDoc = {
  slug: string;
  path: string;
  navLabel: string;
  title: string;
  description: string;
  heading: string;
  lead: string;
  updated: string;
  sections: LegalSection[];
};

const updated = "1 January 2027";

export const privacyDoc: LegalDoc = {
  slug: "privacy",
  path: "/privacy",
  navLabel: "Privacy",
  title: "Privacy and children’s data | 1stInning",
  description:
    "How 1stInning handles team, player, and family data: who runs the service, what we collect, who can see children’s contact details and photos, how guardian access and roles work, how long we keep data, and how to request access or deletion.",
  heading: "Privacy and children’s data",
  lead: "1stInning helps volunteer coaches collect availability and keep an attendance record. Teams often include children, so this policy explains in plain language what we collect, who can see it, how long we keep it, and the choices you have. This is a starting policy and may be updated.",
  updated,
  sections: [
    {
      heading: "Who runs the service and how to contact us",
      body: [
        "1stInning is a team-management tool for volunteer coaches, managers, players, and families, reached at the1stinning.com. It is offered free for volunteer coaches.",
        `For any privacy question, or to ask for access to, correction of, or deletion of data, email ${TRUST_CONTACT_EMAIL}. Please write from the email address on the account so we can verify the request.`,
        "The person who controls the data stored in 1stInning for a given team is usually that team’s owner (the coach or club that created it). 1stInning stores and processes the data on their behalf and for the purpose of running the service.",
      ],
    },
    {
      heading: "What we collect",
      body: [
        "Account holders: your name, email address, and a password, which is stored only as a salted hash and never in plain text.",
        "Players: the coach or owner adds each player’s name, and may add a jersey number, position, notes, a photo, and contact details such as an email, phone number, postal address, and a guardian’s name, email, and phone number.",
        "Team activity: the events you create, RSVP replies and their notes, attendance marks (including who recorded each mark and when), team announcements, and event comments.",
        "Technical data needed to run the service: a session cookie to keep you signed in, and server logs with basic request information. We do not use advertising or third-party tracking cookies.",
        "We do not sell personal data, show ads, or use the data to profile anyone for advertising.",
      ],
    },
    {
      heading: "Children’s data",
      body: [
        "Many teams include children. A child’s details are added by the coach or by a parent or guardian, not by the child signing up alone.",
        "By adding a child or a child’s contact details, the person adding them confirms they have the right to do so, which for a child means the permission of that child’s parent or guardian.",
        "A guardian can ask the team owner, or us, to see, correct, or delete the details held about their child at any time using the contact above.",
      ],
    },
    {
      heading: "Who can see what",
      body: [
        "Roles. Each person on a team is an owner, a coach, a parent or guardian, or a player. What someone can see depends on their role and the team they belong to.",
        "Contact details. Player and guardian contact details (email, phone, address) are visible only to the owners and coaches of that team. Parents and players viewing the roster do not see other families’ contact details.",
        "Photos. A player’s photo is served only to signed-in members of the same team.",
        "Team isolation. A team’s data is never shared with another team. Every request is checked against the signed-in member’s team and role before any data is returned.",
      ],
    },
    {
      heading: "How guardian access and roles work",
      body: [
        "A coach or owner can link a parent or guardian account to a specific player. A linked guardian can RSVP for that player and view the team schedule and roster appropriate to their role.",
        "A guardian’s actions affect only the player they are linked to. When the link is removed, that access ends.",
        "Invitations are sent by link or email and expire after a set time. The person opening an invite joins only the team and role named in it.",
      ],
    },
    {
      heading: "How we use the data",
      body: [
        "To run the team: to show the roster, collect availability, record attendance, produce simple insights, and let members message and comment within the team.",
        "To send notices: when an email address is on file, the service can email event notices and RSVP reminders. When email is not available, those notices are shown in the app instead.",
        "We do not use the data for advertising and do not sell it.",
      ],
    },
    {
      heading: "Email and sign-in",
      body: [
        "Sign-in uses a password or a one-time, time-limited email link, and new accounts confirm their email before first sign-in.",
        "Outgoing email (confirmation, sign-in links, invitations, and reminders) is delivered through a third-party email provider acting on our behalf.",
      ],
    },
    {
      heading: "Where data is stored and who processes it",
      body: [
        "Data is stored with reputable cloud hosting and database providers that process it on our behalf to run the service. They are not permitted to use it for their own purposes.",
        "We share personal data with these service providers only as needed to operate 1stInning, and otherwise only where the law requires it.",
      ],
    },
    {
      heading: "How long we keep data",
      body: [
        "We keep a team’s data for as long as the team is active so the roster, schedule, and attendance record stay available.",
        "When a team or account is deleted, its data is removed. Deleting a team removes its players, events, RSVPs, attendance, announcements, and comments. Deleting a player removes that player’s RSVPs and attendance.",
        "You can export your roster and attendance as CSV at any time to keep your own copy.",
      ],
    },
    {
      heading: "Your rights and choices",
      body: [
        "You can ask to see the data held about you or your child, to correct it, or to delete it.",
        `Coaches and owners can edit or remove a player directly on the roster. For anything else, email ${TRUST_CONTACT_EMAIL} from the account’s email address.`,
        "Depending on where you live, you may have additional rights under local data-protection law; we will honour those rights where they apply.",
      ],
    },
    {
      heading: "Security",
      body: [
        "Passwords are stored only as salted hashes. Every request is checked against the signed-in member’s team and role, and player photos are served only to team members.",
        "No online service can be guaranteed perfectly secure, so please use a strong, unique password and keep your sign-in details private.",
      ],
    },
    {
      heading: "Changes to this policy",
      body: [
        "We may update this policy as the service changes. The date at the top shows when it was last updated, and significant changes will be reflected here.",
      ],
    },
  ],
};

export const termsDoc: LegalDoc = {
  slug: "terms",
  path: "/terms",
  navLabel: "Terms",
  title: "Terms of use | 1stInning",
  description:
    "The terms for using 1stInning: the free plan, acceptable use, your responsibility for the people you add, and the limits of the service.",
  heading: "Terms of use",
  lead: "By creating an account or using 1stInning you agree to these terms.",
  updated,
  sections: [
    {
      heading: "The free plan",
      body: [
        "1stInning is offered free for volunteer coaches with unlimited roster size and up to three owned teams per account. Features and limits may change over time.",
        "The service is provided as-is, without a paid support commitment or uptime guarantee.",
      ],
    },
    {
      heading: "Your account",
      body: [
        "Keep your sign-in details private. You are responsible for activity under your account.",
        "Provide accurate information and a password of at least 10 characters with a letter and a number.",
      ],
    },
    {
      heading: "Adding other people",
      body: [
        "When you add a player or invite a parent, coach, or player, you confirm you have permission to store their details and to invite them. For a child, that permission comes from the child’s parent or guardian.",
        "Use the contact details you are given only to run the team. Do not upload content you do not have the right to share.",
      ],
    },
    {
      heading: "Acceptable use",
      body: [
        "Do not misuse the service, attempt to access other teams’ data, or use it to harass anyone.",
        "We may pause or remove a team or account that breaks these terms or the law.",
      ],
    },
    {
      heading: "Limits",
      body: [
        "To the extent the law allows, 1stInning is not liable for lost data or indirect loss. Keep your own copy of anything important; you can export the roster and attendance as CSV at any time.",
        `Questions about these terms: ${TRUST_CONTACT_EMAIL}.`,
      ],
    },
  ],
};

export const supportDoc: LegalDoc = {
  slug: "support",
  path: "/support",
  navLabel: "Support",
  title: "Support and help | 1stInning",
  description:
    "Get help with 1stInning: how to reach support, what to include, and where to find the walkthrough and answers to common questions.",
  heading: "Support and help",
  lead: "Here is how to get help, and where to look first.",
  updated,
  sections: [
    {
      heading: "Contact",
      body: [
        `Email ${TRUST_CONTACT_EMAIL} with your question. Include your account email, the team name, and what you were trying to do, so we can help faster.`,
        "This is a volunteer-run service, so replies may take a little time.",
      ],
    },
    {
      heading: "Try these first",
      body: [
        "The walkthrough shows the whole flow from creating a team to marking attendance.",
        "The questions page answers the most common things coaches and families ask.",
      ],
    },
    {
      heading: "Privacy and deletion",
      body: [
        "To ask who can see a child’s details, how guardian access works, or to request deletion, see the privacy page or email the address above.",
      ],
    },
  ],
};

export const legalDocs: LegalDoc[] = [privacyDoc, termsDoc, supportDoc];

export const legalBySlug: Record<string, LegalDoc> = Object.fromEntries(
  legalDocs.map((doc) => [doc.slug, doc]),
);

export const trustLinks = legalDocs.map((doc) => ({ path: doc.path, label: doc.navLabel }));
