import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  disablePush,
  enablePush,
  getPushState,
  iosNeedsInstall,
  type PushState,
} from "@/lib/push";

export function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getPushState().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle(enable: boolean) {
    setBusy(true);
    setError(null);
    try {
      setState(enable ? await enablePush() : await disablePush());
    } catch {
      setError(
        enable ? "Could not turn on push on this device." : "Could not turn off push.",
      );
    } finally {
      setBusy(false);
    }
  }

  // Hide the card entirely where push can never work, so it is not noise.
  if (state === null || state === "unsupported" || state === "unavailable") {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Push notifications</CardTitle>
        <CardDescription>
          Get a notification on this device for new announcements, schedule changes, and RSVP
          reminders, even when the app is closed. In-app notices and email still work as a fallback.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {iosNeedsInstall() ? (
          <p className="text-sm text-muted-foreground">
            On iPhone or iPad, add 1stInning to your Home Screen first, then open it from there to
            turn on push.
          </p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {state === "blocked" ? (
          <p className="text-sm text-muted-foreground">
            Notifications are blocked for this site. Allow them in your browser settings, then
            reload this page.
          </p>
        ) : state === "on" ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm">Push is on for this device.</p>
            <Button variant="outline" disabled={busy} onClick={() => void toggle(false)}>
              Turn off
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm">Push is off for this device.</p>
            <Button disabled={busy} onClick={() => void toggle(true)}>
              {busy ? "Turning on…" : "Turn on push"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
