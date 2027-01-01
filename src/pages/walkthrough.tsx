import { Link } from "react-router-dom";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { familySteps, walkthroughMeta, walkthroughSteps } from "../../shared/walkthrough";
import { useSession } from "@/lib/session";

export function WalkthroughPage() {
  const { user } = useSession();

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="text-sm font-medium text-primary">Walkthrough</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{walkthroughMeta.heading}</h1>
        <p className="max-w-2xl text-muted-foreground">{walkthroughMeta.lead}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button nativeButton={false} render={<Link to={user ? "/teams" : "/sign-up"} />}>
            {user ? "Open your teams" : "Create free team"}
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link to="/faq" />}>
            Read the questions
          </Button>
        </div>
      </section>

      <ol className="space-y-5">
        {walkthroughSteps.map((step, index) => (
          <li key={step.id} id={step.id} className="scroll-mt-24 overflow-hidden rounded-3xl bg-card ring-1 ring-foreground/10">
            <div className="space-y-3 p-5">
              <p className="text-sm font-medium text-primary">Step {index + 1}</p>
              <h2 className="font-heading text-xl font-semibold">{step.title}</h2>
              <p className="text-sm text-muted-foreground">{step.who}</p>
            </div>
            <picture>
              <source media="(min-width: 768px)" srcSet={step.image} />
              <img src={step.mobileImage} alt={step.imageAlt} className="mx-auto w-full max-w-md border-y bg-muted md:max-w-none" />
            </picture>
            <div className="space-y-3 p-5">
              <p>
                <span className="font-medium">What you see. </span>
                {step.see}
              </p>
              <p>
                <span className="font-medium">What to do. </span>
                {step.doThis}
              </p>
              <p className="text-sm text-muted-foreground">{step.next}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">If you are a parent or player</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          You do not create the team. The coach sends the invite. These three steps are the whole job on a normal week.
        </p>
        <ol className="grid gap-3 sm:grid-cols-3">
          {familySteps.map((step, index) => (
            <li key={step.title} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
              <p className="text-sm font-medium text-primary">Step {index + 1}</p>
              <h3 className="mt-1 font-medium">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
        <h2 className="font-heading text-lg font-semibold">A note you can send with the invite</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          We are using 1stInning for the team. Open this invite on your phone. Then open the next date and tap Yes, No, or Maybe so I know who is coming.
        </p>
      </section>
      <SiteFooter />
    </div>
  );
}
