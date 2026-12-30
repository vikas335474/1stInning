import { useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, type Announcement, type Team } from "@/lib/api";
import { formatWhen } from "@/lib/datetime";

type TeamContext = { team: Team; canManage: boolean };

export function MessagesPage() {
  const { teamId } = useParams();
  const { team } = useOutletContext<TeamContext>();
  const [announcements, setAnnouncements] = useState<Announcement[] | null>(null);
  const [canPost, setCanPost] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);

  async function load() {
    if (!teamId) return;
    setError(null);
    try {
      const data = await api<{ announcements: Announcement[]; canPost: boolean }>(
        `/api/teams/${teamId}/announcements`,
      );
      setAnnouncements(data.announcements);
      setCanPost(data.canPost);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load announcements.");
    }
  }

  useEffect(() => {
    void load();
  }, [teamId]);

  async function postAnnouncement(submit: React.FormEvent) {
    submit.preventDefault();
    if (!teamId) return;
    setPending(true);
    setError(null);
    try {
      await api(`/api/teams/${teamId}/announcements`, {
        method: "POST",
        body: JSON.stringify({ title, body }),
      });
      setTitle("");
      setBody("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not post the announcement.");
    } finally {
      setPending(false);
    }
  }

  if (error && !announcements) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!announcements) {
    return <LoadingState label="Loading announcements…" />;
  }

  return (
    <div className="space-y-5">
      {error ? <ErrorState message={error} /> : null}
      <div>
        <h2 className="font-heading text-xl font-semibold">Messages</h2>
        <p className="text-sm text-muted-foreground">
          Team announcements for {team.name}. Event comments live on each schedule date.
        </p>
      </div>

      {canPost ? (
        <Card>
          <CardHeader>
            <CardTitle>Post an announcement</CardTitle>
            <CardDescription>Everyone on this team can read it. Other teams cannot.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(submit) => void postAnnouncement(submit)}>
              <div className="space-y-2">
                <Label htmlFor="announcement-title">Title</Label>
                <Input
                  id="announcement-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Kit reminder"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="announcement-body">Message</Label>
                <Textarea
                  id="announcement-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Bring both kits and a full water bottle."
                  required
                />
              </div>
              <Button type="submit" disabled={pending}>
                {pending ? "Posting…" : "Post announcement"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {announcements.length === 0 ? (
        <EmptyState
          title="No announcements yet"
          body={
            canPost
              ? "Post the first note so parents and players know what changed."
              : "The coach has not posted an announcement yet."
          }
        />
      ) : (
        <div className="grid gap-3">
          {announcements.map((item) => (
            <Card key={item.id} size="sm">
              <CardHeader>
                <CardTitle>{item.title || "Team announcement"}</CardTitle>
                <CardDescription>
                  {item.authorName} · {formatWhen(item.createdAt)}
                </CardDescription>
              </CardHeader>
              <CardContent>{item.body}</CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
