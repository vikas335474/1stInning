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
    "How 1stInning handles team, player, and family data: who runs the service, who can see children’s contact details and photos, how guardian access works, and how to request deletion.",
  heading: "Privacy and children’s data",
  lead: "1stInning helps volunteer coaches collect availability and keep an attendance record. This page explains what we store, who can see it, and how to remove it.",
  updated,
  sections: [
    {
      heading: "Who runs the service",
      body: [
        "1stInning is a free team-management tool for volunteer coaches, managers, and families, reached at the1stinning.com.",
        `You can contact the person who operates the service at ${TRUST_CONTACT_EMAIL} for any privacy question, access request, or deletion request.`,
      ],
    },
    {
      heading: "What we store",
      body: [
        "Account holders: your name, email address, and a hashed password. Email sign-in links are one-time and time limited.",
        "Players: a coach or owner adds each player’s name, and may add a jersey number, position, notes, a photo, and contact details such as an email, phone number, address, and a guardian’s name, email, and phone.",
        "Team activity: events, RSVP replies and notes, attendance marks, announcements, and event comments.",
        "We do not sell data, show ads, or use the data for advertising.",
      ],
    },
    {
      heading: "Who can see children’s contact details and photos",
      body: [
        "Player contact details (email, phone, address, and guardian contacts) are visible only to the coaches and owners of that team. Players and parents viewing the roster do not see other families’ contact details.",
        "Player photos are served only to signed-in members of the same team.",
        "A team’s data is never shared with another team. Each request is checked against the signed-in member’s team and role.",
      ],
    },
    {
      heading: "How guardian access works",
      body: [
        "A coach or owner can link a parent or guardian account to a specific player. A linked guardian can RSVP for that player and see the team schedule and roster for their role.",
        "A guardian’s actions affect only the player they are linked to. Removing the link removes that access.",
      ],
    },
    {
      heading: "How to request deletion",
      body: [
        `To delete an account, a team, or a single player’s record, email ${TRUST_CONTACT_EMAIL} from the address on the account, or ask the team owner to remove a player from the roster.`,
        "Removing a team deletes its players, events, RSVPs, attendance, messages, and comments. Removing a player deletes that player’s RSVPs and attendance.",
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
