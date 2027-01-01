import { Link } from "react-router-dom";
import { SiteFooter } from "@/components/site-footer";
import { faqs } from "../../shared/faq";

export function FaqPage() {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p className="text-sm font-medium text-primary">Questions</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Answers for coaches and families</h1>
        <p className="max-w-2xl text-muted-foreground">
          Short answers about the free plan, RSVP, roster contacts, and the first week with a team.
        </p>
      </section>
      <div className="space-y-3">
        {faqs.map((item) => (
          <section key={item.question} className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="font-heading text-lg font-semibold">{item.question}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{item.answer}</p>
          </section>
        ))}
      </div>
      <p className="text-sm">
        Prefer to see the screens in order? <Link className="underline" to="/walkthrough">Open the walkthrough</Link>.
      </p>
      <SiteFooter />
    </div>
  );
}
