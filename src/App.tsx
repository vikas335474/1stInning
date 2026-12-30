import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { RequireAuth } from "@/components/require-auth";
import { SessionProvider } from "@/lib/session";
import { MagicConsumePage, MagicLinkPage, SignInPage, SignUpPage } from "@/pages/auth";
import { CreateTeamPage } from "@/pages/create-team";
import { InvitePage } from "@/pages/invite";
import { LandingPage } from "@/pages/landing";
import { RosterPage } from "@/pages/roster";
import { ComingSoonPage, TeamHomePage, TeamLayout } from "@/pages/team-home";
import { TeamsPage } from "@/pages/teams";

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/sign-up" element={<SignUpPage />} />
            <Route path="/magic-link" element={<MagicLinkPage />} />
            <Route path="/magic" element={<MagicConsumePage />} />
            <Route path="/invite/:token" element={<InvitePage />} />
            <Route
              path="/teams"
              element={
                <RequireAuth>
                  <TeamsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/teams/new"
              element={
                <RequireAuth>
                  <CreateTeamPage />
                </RequireAuth>
              }
            />
            <Route
              path="/teams/:teamId"
              element={
                <RequireAuth>
                  <TeamLayout />
                </RequireAuth>
              }
            >
              <Route index element={<TeamHomePage />} />
              <Route path="roster" element={<RosterPage />} />
              <Route
                path="schedule"
                element={
                  <ComingSoonPage
                    title="Schedule"
                    body="Practices, matches, and recurring events land in the next milestone."
                  />
                }
              />
              <Route
                path="insights"
                element={
                  <ComingSoonPage
                    title="Insights"
                    body="Attendance and playing-time summaries will show up here after events exist."
                  />
                }
              />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}
