import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PushToggle } from "@/components/push-toggle";
import { EmptyState, ErrorState, LoadingState } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";

type Notice = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  emailSent: boolean;
  createdAt: string;
};

export function NotificationsPage() {
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const data = await api<{ notifications: Notice[] }>("/api/notifications");
      setNotices(data.notifications);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load notices.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function markAll() {
    try {
      await api("/api/notifications/read-all", { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not mark notices as read.");
    }
  }

  async function openNotice(notice: Notice) {
    if (!notice.readAt) {
      await api(`/api/notifications/${notice.id}/read`, { method: "POST" }).catch(() => undefined);
    }
  }

  if (error && !notices) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!notices) {
    return <LoadingState label="Loading notices…" />;
  }

  const unread = notices.filter((notice) => !notice.readAt).length;

  return (
    <div className="space-y-5">
      {error ? <ErrorState message={error} /> : null}
      <PushToggle />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Notices</h1>
          <p className="text-sm text-muted-foreground">
            Announcements, new events, cancellations, and RSVP reminders. Email is sent when a mail provider is configured; otherwise the notice stays here.
          </p>
        </div>
        {unread > 0 ? (
          <Button variant="outline" onClick={() => void markAll()}>
            Mark all read
          </Button>
        ) : null}
      </div>
      {notices.length === 0 ? (
        <EmptyState
          title="No notices yet"
          body="When a coach posts an announcement or adds an event, it will show up here."
        />
      ) : (
        <div className="grid gap-3">
          {notices.map((notice) => (
            <Card key={notice.id} className={notice.readAt ? "" : "border-primary/40"}>
              <CardHeader>
                <CardTitle>{notice.title}</CardTitle>
                <CardDescription>
                  {notice.readAt ? "Read" : "Unread"}
                  {notice.emailSent ? " · Email sent" : " · In-app"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm">{notice.body}</p>
                {notice.href ? (
                  <Link
                    className="text-sm underline"
                    to={notice.href}
                    onClick={() => void openNotice(notice)}
                  >
                    Open
                  </Link>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
