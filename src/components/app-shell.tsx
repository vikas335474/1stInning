import { Link, NavLink, Outlet } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

export function AppShell() {
  const { user } = useSession();

  async function signOut() {
    await api("/api/auth/signout", { method: "POST" });
    window.location.assign("/");
  }

  return (
    <div className="min-h-svh bg-[oklch(0.985_0.01_145)]">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to={user ? "/teams" : "/"} className="font-heading text-lg font-semibold tracking-tight">
            1stInning
          </Link>
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <NavLink
                  to="/teams"
                  className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline"
                >
                  Teams
                </NavLink>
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
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-24 sm:pb-10">
        <Outlet />
      </main>
    </div>
  );
}
