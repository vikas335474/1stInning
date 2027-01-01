import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const KEY = "1stinning-guide-hidden";

export function CoachGuide({ teamId }: { teamId?: string }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });

  if (hidden) return null;

  const steps = teamId
    ? [
        ["Add the roster", `/teams/${teamId}/roster`, "Save a photo and a parent email so the player is easy to recognise and the notice can reach the family."],
        ["Post the week", `/teams/${teamId}/schedule`, "Add the next training session or match, then collect Yes, No, or Maybe."],
        ["Mark attendance", `/teams/${teamId}/schedule`, "After the session, mark who was there. Insights uses those marks."],
      ]
    : [
        ["Create a team", "/teams/new", "Name the squad and pick the sport. The schedule will use that sport’s words."],
        ["Read the walkthrough", "/walkthrough", "Nine steps show what each screen is for, from the roster to the weekly summary."],
      ];

  return (
    <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-semibold">First week on 1stInning</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Follow these in order. Each line says what the screen is for.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            try {
              localStorage.setItem(KEY, "1");
            } catch {
              // The guide can still hide for this visit.
            }
            setHidden(true);
          }}
        >
          Hide
        </Button>
      </div>
      <ol className="mt-3 space-y-3">
        {steps.map(([title, to, body], index) => (
          <li key={title} className="text-sm">
            <Link className="font-medium underline" to={to}>
              {index + 1}. {title}
            </Link>
            <p className="text-muted-foreground">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
