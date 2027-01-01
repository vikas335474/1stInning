import { Link } from "react-router-dom";
import { SiteFooter } from "@/components/site-footer";
import { privacyDoc, supportDoc, termsDoc, type LegalDoc } from "../../shared/legal";

function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link className="underline" to="/">
          1stInning
        </Link>{" "}
        / <span>{doc.heading}</span>
      </nav>
      <header className="space-y-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">{doc.heading}</h1>
        <p className="max-w-2xl text-base text-muted-foreground">{doc.lead}</p>
        <p className="text-xs text-muted-foreground">Last updated {doc.updated}.</p>
      </header>
      <div className="max-w-2xl space-y-6">
        {doc.sections.map((section) => (
          <section key={section.heading} className="space-y-2">
            <h2 className="font-heading text-xl font-semibold">{section.heading}</h2>
            {section.body.map((paragraph, index) => (
              <p key={index} className="text-sm text-muted-foreground">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
      <SiteFooter />
    </div>
  );
}

export function PrivacyPage() {
  return <LegalPage doc={privacyDoc} />;
}

export function TermsPage() {
  return <LegalPage doc={termsDoc} />;
}

export function SupportPage() {
  return <LegalPage doc={supportDoc} />;
}
