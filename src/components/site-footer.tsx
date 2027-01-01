import { Link } from "react-router-dom";
import { BrandMark } from "@/components/brand";
import { guideLinks, sportLinks } from "../../shared/marketing";

export function SiteFooter() {
  return (
    <footer className="mt-4 border-t pt-6 text-sm text-muted-foreground">
      <div className="flex items-center gap-2">
        <BrandMark className="size-8" />
        <p className="font-medium text-foreground">1stInning</p>
      </div>
      <p className="mt-2">Free RSVP and unlimited roster for volunteer coaches. No ads.</p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        <Link className="underline" to="/walkthrough">
          Walkthrough
        </Link>
        <Link className="underline" to="/faq">
          Questions
        </Link>
        <Link className="underline" to="/blog">
          Blog
        </Link>
        {guideLinks.map(([slug, label]) => (
          <Link key={slug} className="underline" to={`/guides/${slug}`}>
            {label}
          </Link>
        ))}
        <Link className="underline" to="/alternatives/teamsnap">
          TeamSnap alternative
        </Link>
        <Link className="underline" to="/alternatives/spond">
          Spond alternative
        </Link>
        {sportLinks.map(([id, label]) => (
          <Link key={id} className="underline" to={`/sports/${id}`}>
            {label} teams
          </Link>
        ))}
      </div>
    </footer>
  );
}
