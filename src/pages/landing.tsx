import { Link } from "react-router-dom";
import { PromotionBanner } from "@/components/promotion-banner";
import { SiteFooter } from "@/components/site-footer";
import { sportLinks } from "../../shared/marketing";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/lib/session";

export function LandingPage() {
  const { user } = useSession();

  return (
    <div className="space-y-8">
      <PromotionBanner />
      <section className="rounded-2xl bg-[oklch(0.32_0.06_150)] px-5 py-10 text-white sm:px-10 sm:py-14">
        <p className="text-sm font-medium text-white/80">Free for volunteer coaches</p>
        <h1 className="mt-3 max-w-xl font-heading text-3xl font-semibold tracking-tight sm:text-5xl">
          Run the team without paying for RSVPs.
        </h1>
        <p className="mt-4 max-w-xl text-base text-white/85 sm:text-lg">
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
            className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
            render={<Link to="/sign-in" />}
          >
            Sign in
          </Button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Unlimited roster</CardTitle>
            <CardDescription>Add every player and parent on the free plan.</CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            Invite families with a link. No per-player fees, and no ads on the free plan.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Built for the sideline</CardTitle>
            <CardDescription>Phone-first screens for coaches who manage from the car park.</CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            Create a team, keep the roster current, and share invite links in a few taps.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Any sport, same workflow</CardTitle>
            <CardDescription>Soccer, cricket, basketball, hockey, and custom sports.</CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            Sport choice is stored with the team so later screens can say Match or Game, Training or Practice.
          </CardContent>
        </Card>
      </section>
      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">Compare and pick a sport</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          See how the free plan compares, then open the page for the sport you coach.
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link className="underline" to="/alternatives/teamsnap">
            TeamSnap alternative
          </Link>
          <Link className="underline" to="/alternatives/spond">
            Spond alternative
          </Link>
          {sportLinks.map(([id, label]) => (
            <Link key={id} className="underline" to={`/sports/${id}`}>
              {label}
            </Link>
          ))}
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
