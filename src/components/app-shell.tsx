import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

export function AppShell() {
  const { user } = useSession();
  const [unread, setUnread] = useState(0);
  const [offline, setOffline] = useState(typeof navigator !== "undefined" ? !navigator.onLine : false);
  const [installEvent, setInstallEvent] = useState<Event | null>(null);

  useEffect(() => {
    function onOnline() {
      setOffline(false);
    }
    function onOffline() {
      setOffline(true);
    }
    function onInstall(event: Event) {
      event.preventDefault();
      setInstallEvent(event);
    }
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onInstall);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onInstall);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }
    let cancelled = false;
    async function loadUnread() {
      try {
        const data = await api<{ unread: number }>("/api/notifications");
        if (!cancelled) setUnread(data.unread);
      } catch {
        if (!cancelled) setUnread(0);
      }
    }
    void loadUnread();
    const timer = window.setInterval(() => void loadUnread(), 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [user]);

  async function signOut() {
    await api("/api/auth/signout", { method: "POST" });
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    window.location.assign("/");
  }

  async function installApp() {
    const promptEvent = installEvent as Event & { prompt?: () => Promise<void> };
    if (!promptEvent?.prompt) return;
    await promptEvent.prompt();
    setInstallEvent(null);
  }

  return (
    <div className="min-h-svh bg-[oklch(0.985_0.01_145)]">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to={user ? "/teams" : "/"} className="font-heading text-lg font-semibold tracking-tight">
            1stInning
          </Link>
          <div className="flex items-center gap-2">
            {installEvent ? (
              <Button variant="outline" size="sm" onClick={() => void installApp()}>
                Install
              </Button>
            ) : null}
            {user ? (
              <>
                <NavLink
                  to="/notifications"
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  Notices{unread > 0 ? ` (${unread})` : ""}
                </NavLink>
                <NavLink
                  to="/teams"
                  className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline"
                >
                  Teams
                </NavLink>
                {user.siteAdmin ? (
                  <NavLink to="/admin" className="text-sm text-muted-foreground hover:text-foreground">
                    Admin
                  </NavLink>
                ) : null}
                <span className="hidden max-w-40 truncate text-sm text-muted-foreground md:inline">
                  {user.name}
                </span>
                <Button variant="outline" size="sm" onClick={() => void signOut()}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/sign-in" />}>
                  Sign in
                </Button>
                <Button size="sm" nativeButton={false} render={<Link to="/sign-up" />}>
                  Create free team
                </Button>
              </>
            )}
          </div>
        </div>
        {offline ? (
          <p className="border-t bg-muted px-4 py-2 text-center text-sm">
            You are offline. The last saved schedule and RSVP can still be viewed.
          </p>
        ) : null}
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 sm:pb-10">
        <Outlet />
      </main>
    </div>
  );
}
