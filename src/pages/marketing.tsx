import { Link, useParams } from "react-router-dom";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { usePageMeta } from "@/lib/seo";
import { useSession } from "@/lib/session";

type MarketingCopy = {
  title: string;
  description: string;
  heading: string;
  lead: string;
  points: { title: string; body: string }[];
};

const alternatives: Record<string, MarketingCopy> = {
  teamsnap: {
    title: "TeamSnap alternative for free RSVP | 1stInning",
    description:
      "A free TeamSnap alternative for volunteer coaches. Unlimited roster, free RSVP, no ads.",
    heading: "A TeamSnap alternative that keeps RSVP free",
    lead: "Volunteer coaches often need a roster, a schedule, and a yes or no from families. 1stInning covers that without charging for availability.",
    points: [
      {
        title: "RSVP stays on the free plan",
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
  spond: {
    title: "Spond alternative for volunteer coaches | 1stInning",
    description:
      "A free Spond alternative for sports teams. Schedule, RSVP, attendance, and team messages.",
    heading: "A Spond alternative built around the weekly schedule",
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

const sports: Record<string, MarketingCopy> = {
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
};

function MarketingPage({ copy }: { copy: MarketingCopy }) {
  const { user } = useSession();
  usePageMeta(copy.title, copy.description);

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <p className="text-sm font-medium text-muted-foreground">Free for volunteer coaches</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{copy.heading}</h1>
        <p className="max-w-2xl text-base text-muted-foreground">{copy.lead}</p>
        <Button nativeButton={false} render={<Link to={user ? "/teams/new" : "/sign-up"} />}>
          Create free team
        </Button>
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        {copy.points.map((point) => (
          <Card key={point.title}>
            <CardHeader>
              <CardTitle>{point.title}</CardTitle>
              <CardDescription>{point.body}</CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
        ))}
      </section>
      <SiteFooter />
    </div>
  );
}

export function AlternativePage() {
  const { slug } = useParams();
  const copy = slug ? alternatives[slug] : undefined;
  if (!copy) {
    return (
      <div className="space-y-3">
        <h1 className="font-heading text-2xl font-semibold">Page not found</h1>
        <p className="text-sm text-muted-foreground">That comparison page is not available.</p>
        <Link className="underline" to="/">
          Back to 1stInning
        </Link>
      </div>
    );
  }
  return <MarketingPage copy={copy} />;
}

export function SportPage() {
  const { sport } = useParams();
  const copy = sport ? sports[sport] : undefined;
  if (!copy) {
    return (
      <div className="space-y-3">
        <h1 className="font-heading text-2xl font-semibold">Sport page not found</h1>
        <p className="text-sm text-muted-foreground">That sport page is not available yet.</p>
        <Link className="underline" to="/">
          Back to 1stInning
        </Link>
      </div>
    );
  }
  return <MarketingPage copy={copy} />;
}
