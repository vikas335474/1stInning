import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BrandLockup } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { trustLinks } from "../../shared/legal";

export function AppShell() {
  const { user } = useSession();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [offline, setOffline] = useState(typeof navigator !== "undefined" ? !navigator.onLine : false);
  const [installEvent, setInstallEvent] = useState<Event | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(location.pathname);
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname);
    setMenuOpen(false);
  }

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
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("keydown", onKey);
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
    <div className="min-h-svh bg-background">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <BrandLockup to={user ? "/teams" : "/"} className="min-w-0" />
          <div className="flex shrink-0 items-center gap-2">
            {installEvent ? (
              <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => void installApp()}>
                Install
              </Button>
            ) : null}
            {user ? (
              <>
                <NavLink
                  to="/notifications"
                  className={({ isActive }) =>
                    `rounded-full px-3 py-1.5 text-sm ${
                      isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    }`
                  }
                >
                  Notices{unread > 0 ? ` (${unread})` : ""}
                </NavLink>
                <Button
                  variant="outline"
                  size="sm"
                  className="sm:hidden"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                >
                  Menu
                </Button>
                <div className="hidden items-center gap-2 sm:flex">
                  <NavLink to="/teams" className="text-sm text-muted-foreground hover:text-foreground">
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
                </div>
              </>
            ) : (
              <>
                <Link to="/walkthrough" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">
                  How it works
                </Link>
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
        {user && menuOpen ? (
          <div className="border-t px-4 py-3 sm:hidden">
            <div className="mx-auto flex max-w-6xl flex-col gap-2">
              <p className="text-sm text-muted-foreground">{user.name}</p>
              <Link to="/teams" className="rounded-lg px-2 py-2 text-sm hover:bg-muted" onClick={() => setMenuOpen(false)}>
                Teams
              </Link>
              {user.siteAdmin ? (
                <Link to="/admin" className="rounded-lg px-2 py-2 text-sm hover:bg-muted" onClick={() => setMenuOpen(false)}>
                  Admin
                </Link>
              ) : null}
              <Button variant="outline" onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          </div>
        ) : null}
        {offline ? (
          <p className="border-t bg-muted px-4 py-2 text-center text-sm">
            You are offline. The last saved schedule and RSVP can still be viewed.
          </p>
        ) : null}
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 sm:pb-10">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} 1stInning</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-4 gap-y-2">
            {trustLinks.map((link) => (
              <Link key={link.path} className="underline hover:text-foreground" to={link.path}>
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
