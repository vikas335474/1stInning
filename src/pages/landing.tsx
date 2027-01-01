import { Link } from "react-router-dom";
import { PromotionBanner } from "@/components/promotion-banner";
import { SiteFooter } from "@/components/site-footer";
import { sportLinks } from "../../shared/marketing";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HERO_ART, sportArt } from "@/lib/sport-art";
import { useSession } from "@/lib/session";

const features = [
  {
    title: "Unlimited roster",
    body: "Add every player, photo, and guardian. Invite families with a link. No per-player fees.",
  },
  {
    title: "Built for the sideline",
    body: "Phone-first screens for coaches who check RSVP from the car park, then mark attendance after the session.",
  },
  {
    title: "Any sport, same workflow",
    body: "Soccer, cricket, basketball, hockey, and custom sports. The schedule uses the words that team already uses.",
  },
];

const steps = [
  { title: "Create the team", body: "Name the squad, pick the sport, and set the season." },
  { title: "Add the roster", body: "Save a photo and a contact so families can be reached." },
  { title: "Post the week", body: "Collect Yes, No, or Maybe, then mark who actually turned up." },
];

export function LandingPage() {
  const { user } = useSession();

  return (
    <div className="space-y-10">
      <PromotionBanner />
      <section className="relative overflow-hidden rounded-3xl">
        <img
          src={HERO_ART}
          alt="A coach talking with young players on a grass pitch at sunset"
          className="hero-photo absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.22_0.05_150_/_0.88)] via-[oklch(0.22_0.05_150_/_0.62)] to-[oklch(0.22_0.05_150_/_0.28)]" />
        <div className="relative px-5 py-12 text-white sm:px-10 sm:py-16">
          <p className="text-sm font-medium text-white/80">Free for volunteer coaches</p>
          <h1 className="mt-3 max-w-xl font-heading text-3xl font-semibold tracking-tight sm:text-5xl">
            Run the team without paying for RSVPs.
          </h1>
          <p className="mt-4 max-w-xl text-base text-white/90 sm:text-lg">
            1stInning is team management for coaches, managers, and parents. Unlimited roster, no ads,
            and a free plan that stays useful after the first week of the season.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" variant="secondary" nativeButton={false} render={<Link to={user ? "/teams/new" : "/sign-up"} />}>
              Create free team
            </Button>
            <Button
              size="lg"
              variant="outline"
              nativeButton={false}
              className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              render={<Link to="/walkthrough" />}
            >
              See how it works
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {features.map((feature) => (
          <Card key={feature.title} className="shadow-sm">
            <CardHeader>
              <CardTitle>{feature.title}</CardTitle>
              <CardDescription>{feature.body}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-heading text-xl font-semibold">New to the app?</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              The walkthrough shows each screen in order, from the first account to the weekly attendance summary.
            </p>
          </div>
          <Link className="text-sm font-medium underline" to="/walkthrough">
            Open the walkthrough
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-heading text-xl font-semibold">Pick the sport you coach</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Each sport page uses the same free roster, schedule, and RSVP.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sportLinks.map(([id, label]) => (
            <Link key={id} to={`/sports/${id}`} className="sport-card group overflow-hidden rounded-2xl ring-1 ring-foreground/10">
              <div className="overflow-hidden">
                <img src={sportArt(id)} alt="" className="photo-banner h-36 w-full object-cover" />
              </div>
              <div className="bg-card px-3 py-3">
                <p className="font-medium">{label}</p>
                <p className="text-sm text-muted-foreground">Open {label.toLowerCase()} teams</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 rounded-3xl bg-card p-5 ring-1 ring-foreground/10 sm:grid-cols-3 sm:p-6">
        {steps.map((step, index) => (
          <div key={step.title}>
            <p className="text-sm font-medium text-primary">Step {index + 1}</p>
            <h2 className="mt-1 font-heading text-lg font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">What the free plan gives coaches</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Everything a volunteer coach needs for roster, schedule, and a reply from families, at no cost.
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link className="underline" to="/features/free-rsvp">
            Free RSVP
          </Link>
          <Link className="underline" to="/features/weekly-schedule">
            Weekly schedule
          </Link>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
