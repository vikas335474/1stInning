import { Link } from "react-router-dom";

const sports = [
  ["soccer", "Soccer"],
  ["cricket", "Cricket"],
  ["basketball", "Basketball"],
  ["baseball", "Baseball"],
  ["hockey", "Hockey"],
  ["volleyball", "Volleyball"],
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-4 border-t pt-6 text-sm text-muted-foreground">
      <p className="font-medium text-foreground">1stInning</p>
      <p className="mt-1">Free RSVP and unlimited roster for volunteer coaches. No ads.</p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        <Link className="underline" to="/alternatives/teamsnap">
          TeamSnap alternative
        </Link>
        <Link className="underline" to="/alternatives/spond">
          Spond alternative
        </Link>
        {sports.map(([id, label]) => (
          <Link key={id} className="underline" to={`/sports/${id}`}>
            {label} teams
          </Link>
        ))}
      </div>
    </footer>
  );
}
