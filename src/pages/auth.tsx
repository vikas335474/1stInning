import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BrandMark } from "@/components/brand";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError, type User } from "@/lib/api";
import { HERO_ART } from "@/lib/sport-art";
import { useSession } from "@/lib/session";

function nextPath(params: URLSearchParams) {
  const next = params.get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    return next;
  }
  return "/teams";
}

export function SignInPage() {
  const { refresh } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api<{ user: User }>("/api/auth/signin", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      await refresh();
      navigate(nextPath(params));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthCard
      title="Sign in"
      description="Use your password, or request a magic link."
    >
      <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Sign-in failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Button className="w-full" type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Prefer a link? <Link className="underline" to="/magic-link">Email me a magic link</Link>
      </p>
      <p className="text-sm text-muted-foreground">
        New here? <Link className="underline" to="/sign-up">Create an account</Link>
      </p>
    </AuthCard>
  );
}

export function SignUpPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const data = await api<{ pending: boolean; message: string }>("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the account.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthCard title="Create your account" description="Free for coaches. Confirm your email before signing in.">
      <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Could not sign up</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {message ? (
          <Alert>
            <AlertTitle>Confirm your email</AlertTitle>
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}
        <Field label="Your name" htmlFor="name">
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={10} required />
          <p className="text-xs text-muted-foreground">At least 10 characters, with a letter and a number.</p>
        </Field>
        <Button className="w-full" type="submit" disabled={pending}>
          {pending ? "Creating account…" : "Create free team"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Already have an account? <Link className="underline" to="/sign-in">Sign in</Link>
      </p>
    </AuthCard>
  );
}

export function MagicLinkPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const data = await api<{ message: string }>("/api/auth/magic-link", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send a magic link.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthCard title="Magic link" description="We’ll email a one-time sign-in link. Locally, if email is not configured, the link is printed in the server log.">
      <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Could not create a link</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {message ? (
          <Alert>
            <AlertTitle>Link requested</AlertTitle>
            <AlertDescription>
              <p>{message}</p>
            </AlertDescription>
          </Alert>
        ) : null}
        <Field label="Email" htmlFor="magic-email">
          <Input id="magic-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Button className="w-full" type="submit" disabled={pending}>
          {pending ? "Creating link…" : "Send magic link"}
        </Button>
      </form>
    </AuthCard>
  );
}

export function VerifyEmailPage() {
  const { refresh } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [error, setError] = useState<string | null>(token ? null : "This confirmation link is missing a token.");
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      await api<{ user: User }>("/api/auth/verify", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      await refresh();
      navigate("/teams/new");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not confirm this account.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthCard title="Confirm your email" description="This link finishes creating the account and signs you in.">
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Confirmation failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button className="w-full" disabled={!token || pending} onClick={() => void confirm()}>
        {pending ? "Confirming…" : "Confirm and continue"}
      </Button>
    </AuthCard>
  );
}

export function MagicConsumePage() {
  const { refresh } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [error, setError] = useState<string | null>(token ? null : "This sign-in link is missing a token.");
  const [pending, setPending] = useState(Boolean(token));

  async function consume() {
    setPending(true);
    setError(null);
    try {
      await api<{ user: User }>("/api/auth/magic-link/consume", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      await refresh();
      navigate("/teams");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not use this sign-in link.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthCard title="Signing you in" description="Confirm this one-time link to open your teams.">
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Link not accepted</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button className="w-full" disabled={!token || pending} onClick={() => void consume()}>
        {pending ? "Signing in…" : "Continue to 1stInning"}
      </Button>
    </AuthCard>
  );
}

function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-foreground/10 lg:grid-cols-2">
      <div className="relative hidden min-h-[32rem] lg:block">
        <img
          src={HERO_ART}
          alt="Coach and players on the sideline"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[oklch(0.2_0.04_150_/_0.8)] to-transparent" />
        <p className="absolute right-6 bottom-6 left-6 text-sm text-white">
          Roster, schedule, and RSVP for volunteer coaches. Free, with no ads.
        </p>
      </div>
      <Card className="rounded-none py-6 shadow-none ring-0">
        <CardHeader>
          <BrandMark className="mb-2 lg:hidden" />
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">{children}</CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
