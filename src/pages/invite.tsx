import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/status";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { roleLabel, type TeamRole } from "../../shared/roles";

type InvitePreview = {
  invite: {
    role: string;
    email: string | null;
    expiresAt: string;
    acceptedAt: string | null;
    expired: boolean;
  };
  team: {
    id: string;
    name: string;
    sportName: string;
    ageGroup: string;
    season: string;
  };
};

export function InvitePage() {
  const { token } = useParams();
  const { user, loading } = useSession();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!token) return;
    void api<InvitePreview>(`/api/invites/${token}`)
      .then(setPreview)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load this invite."));
  }, [token]);

  async function accept() {
    if (!token) return;
    setPending(true);
    setError(null);
    try {
      const data = await api<{ teamId: string }>(`/api/invites/${token}/accept`, { method: "POST" });
      navigate(`/teams/${data.teamId}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not accept this invite.");
    } finally {
      setPending(false);
    }
  }

  if (loading || (!preview && !error)) {
    return <LoadingState label="Loading invite…" />;
  }
  if (error && !preview) {
    return <ErrorState message={error} />;
  }
  if (!preview) {
    return <ErrorState message="Invite not found." />;
  }

  const blocked = Boolean(preview.invite.acceptedAt) || preview.invite.expired;

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>Join {preview.team.name}</CardTitle>
          <CardDescription>
            {preview.team.sportName} · {preview.team.ageGroup} · {preview.team.season}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm">
            You were invited as <strong>{roleLabel(preview.invite.role as TeamRole)}</strong>
            {preview.invite.email ? ` for ${preview.invite.email}` : ""}.
          </p>
          {preview.invite.expired ? (
            <Alert variant="destructive">
              <AlertTitle>Invite expired</AlertTitle>
              <AlertDescription>Ask a coach for a new link.</AlertDescription>
            </Alert>
          ) : null}
          {preview.invite.acceptedAt ? (
            <Alert>
              <AlertTitle>Already used</AlertTitle>
              <AlertDescription>This invite link has already been accepted.</AlertDescription>
            </Alert>
          ) : null}
          {error ? <ErrorState message={error} /> : null}
          {!user ? (
            <div className="flex flex-col gap-2">
              <Button nativeButton={false} render={<Link to={`/sign-in?next=${encodeURIComponent(`/invite/${token}`)}`} />}>
                Sign in to accept
              </Button>
              <Button variant="outline" nativeButton={false} render={<Link to={`/sign-up?next=${encodeURIComponent(`/invite/${token}`)}`} />}>
                Create an account
              </Button>
            </div>
          ) : (
            <Button className="w-full" disabled={blocked || pending} onClick={() => void accept()}>
              {pending ? "Joining…" : "Accept invite"}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
