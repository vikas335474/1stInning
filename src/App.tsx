import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { SeoManager } from "@/components/seo-manager";
import { RequireAuth } from "@/components/require-auth";
import { SessionProvider } from "@/lib/session";
import { MagicConsumePage, MagicLinkPage, SignInPage, SignUpPage, VerifyEmailPage } from "@/pages/auth";
import { CreateTeamPage } from "@/pages/create-team";
import { EventPage } from "@/pages/event-page";
import { InsightsPage } from "@/pages/insights";
import { InvitePage } from "@/pages/invite";
import { LandingPage } from "@/pages/landing";
import { AdminPage } from "@/pages/admin";
import { FaqPage } from "@/pages/faq";
import { FeaturePage, GuidePage, SportPage } from "@/pages/marketing";
import { BlogIndexPage, BlogPostPage } from "@/pages/blog";
import { PrivacyPage, SupportPage, TermsPage } from "@/pages/legal";
import { WalkthroughPage } from "@/pages/walkthrough";
import { MessagesPage } from "@/pages/messages";
import { NotificationsPage } from "@/pages/notifications";
import { PlayerAttendancePage } from "@/pages/player-attendance";
import { RosterPage } from "@/pages/roster";
import { SchedulePage } from "@/pages/schedule";
import { TeamHomePage, TeamLayout } from "@/pages/team-home";
import { TeamsPage } from "@/pages/teams";

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <SeoManager />
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/sign-up" element={<SignUpPage />} />
            <Route path="/magic-link" element={<MagicLinkPage />} />
            <Route path="/magic" element={<MagicConsumePage />} />
            <Route path="/verify" element={<VerifyEmailPage />} />
            <Route path="/invite/:token" element={<InvitePage />} />
            <Route path="/walkthrough" element={<WalkthroughPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/features/:slug" element={<FeaturePage />} />
            <Route path="/guides/:slug" element={<GuidePage />} />
            <Route path="/blog" element={<BlogIndexPage />} />
            <Route path="/blog/:slug" element={<BlogPostPage />} />
            <Route path="/alternatives/teamsnap" element={<Navigate to="/features/free-rsvp" replace />} />
            <Route path="/alternatives/spond" element={<Navigate to="/features/weekly-schedule" replace />} />
            <Route path="/alternatives/*" element={<Navigate to="/" replace />} />
            <Route path="/sports/:sport" element={<SportPage />} />
            <Route
              path="/notifications"
              element={
                <RequireAuth>
                  <NotificationsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAuth>
                  <AdminPage />
                </RequireAuth>
              }
            />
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
              <Route path="roster/:playerId/attendance" element={<PlayerAttendancePage />} />
              <Route path="schedule" element={<SchedulePage />} />
              <Route path="schedule/:eventId" element={<EventPage />} />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="insights" element={<InsightsPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}
