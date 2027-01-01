import { Link, useParams } from "react-router-dom";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HERO_ART, sportArt } from "@/lib/sport-art";
import { useSession } from "@/lib/session";
import { alternatives, comparisonRows, guides, sports, type MarketingCopy } from "../../shared/marketing";

function MarketingPage({
  copy,
  showComparison,
  image,
  imageAlt,
}: {
  copy: MarketingCopy;
  showComparison?: boolean;
  image?: string;
  imageAlt?: string;
}) {
  const { user } = useSession();

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl ring-1 ring-foreground/10">
        <img src={image ?? HERO_ART} alt={imageAlt ?? "Youth sports practice"} className="photo-banner h-48 w-full object-cover sm:h-64" />
      </section>
      <section className="space-y-4">
        <p className="text-sm font-medium text-muted-foreground">Free for volunteer coaches</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{copy.heading}</h1>
        <p className="max-w-2xl text-base text-muted-foreground">{copy.lead}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button nativeButton={false} render={<Link to={user ? "/teams/new" : "/sign-up"} />}>
            Create free team
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link to="/walkthrough" />}>
            See how it works
          </Button>
        </div>
      </section>
      {showComparison ? (
        <section className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <caption className="px-4 py-3 text-left font-medium text-foreground">What the free plan includes</caption>
            <thead className="bg-muted/60 text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Feature</th>
                <th className="px-4 py-2 font-medium">1stInning</th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row) => (
                <tr key={row.feature} className="border-t">
                  <td className="px-4 py-2">{row.feature}</td>
                  <td className="px-4 py-2">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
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
  return <MarketingPage copy={copy} showComparison image={HERO_ART} imageAlt="Youth players with a coach" />;
}

export function GuidePage() {
  const { slug } = useParams();
  const copy = slug ? guides[slug] : undefined;
  if (!copy) {
    return (
      <div className="space-y-3">
        <h1 className="font-heading text-2xl font-semibold">Guide not found</h1>
        <p className="text-sm text-muted-foreground">That guide is not available.</p>
        <Link className="underline" to="/">
          Back to 1stInning
        </Link>
      </div>
    );
  }
  return <MarketingPage copy={copy} image={HERO_ART} imageAlt="A coach checking who is coming on a phone" />;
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
  return <MarketingPage copy={copy} image={sportArt(sport)} imageAlt={`${copy.heading}`} />;
}
