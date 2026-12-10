import { Navigate, Route, Routes } from "react-router-dom";
import { useApp } from "./lib/store";
import { AppShell } from "./components/AppShell";

import Landing from "./pages/auth/Landing";
import Login from "./pages/auth/Login";
import ChildProfileWizard from "./pages/auth/ChildProfileWizard";
import Consent from "./pages/auth/Consent";
import Tour from "./pages/auth/Tour";

import Dashboard from "./pages/dashboard/Dashboard";
import ChildSwitcher from "./pages/dashboard/ChildSwitcher";
import ActivityLibrary from "./pages/dashboard/ActivityLibrary";

import CreateStory from "./pages/stories/CreateStory";
import GenerationProgress from "./pages/stories/GenerationProgress";
import StoryLibrary from "./pages/stories/StoryLibrary";
import VideoPlayer from "./pages/stories/VideoPlayer";
import StoryRemix from "./pages/stories/StoryRemix";

import VrLibrary from "./pages/vr/VrLibrary";
import DevicePairing from "./pages/vr/DevicePairing";
import PreVrBriefing from "./pages/vr/PreVrBriefing";
import PostVrDebrief from "./pages/vr/PostVrDebrief";

import AtecAssessment from "./pages/progress/AtecAssessment";
import ProgressDashboard from "./pages/progress/ProgressDashboard";
import Milestones from "./pages/progress/Milestones";
import Messaging from "./pages/progress/Messaging";
import Reports from "./pages/progress/Reports";

import Account from "./pages/settings/Account";
import Accessibility from "./pages/settings/Accessibility";
import Privacy from "./pages/settings/Privacy";

function RequireSession({ children }: { children: React.ReactNode }) {
  const { session, token, backendHealth } = useApp();
  const needsBackendToken = backendHealth.status === "connected" && !token;
  if (!session || needsBackendToken) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, token, backendHealth, childrenList, consentAccepted } = useApp();
  const needsBackendToken = backendHealth.status === "connected" && !token;
  if (!session || needsBackendToken) return <Navigate to="/login" replace />;
  if (childrenList.length === 0) return <Navigate to="/onboarding/child" replace />;
  if (backendHealth.status === "connected" && !consentAccepted) {
    return <Navigate to="/onboarding/consent" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

function RedirectIfAuth({ children }: { children: React.ReactNode }) {
  const { session, token, backendHealth, childrenList } = useApp();
  const isAuthed = Boolean(session) && (backendHealth.status !== "connected" || Boolean(token));
  if (isAuthed) {
    return <Navigate to={childrenList.length > 0 ? "/dashboard" : "/onboarding/child"} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      {/* Auth & onboarding - no shell */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<RedirectIfAuth><Login /></RedirectIfAuth>} />
      <Route path="/onboarding/child" element={<RequireSession><ChildProfileWizard /></RequireSession>} />
      <Route path="/onboarding/consent" element={<RequireSession><Consent /></RequireSession>} />
      <Route path="/onboarding/tour" element={<RequireSession><Tour /></RequireSession>} />

      {/* Dashboard */}
      <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
      <Route path="/dashboard/children" element={<RequireAuth><ChildSwitcher /></RequireAuth>} />
      <Route path="/library" element={<RequireAuth><ActivityLibrary /></RequireAuth>} />

      {/* Stories */}
      <Route path="/stories" element={<Navigate to="/stories/library" replace />} />
      <Route path="/stories/create" element={<RequireAuth><CreateStory /></RequireAuth>} />
      <Route path="/stories/generate/:id" element={<RequireAuth><GenerationProgress /></RequireAuth>} />
      <Route path="/stories/library" element={<RequireAuth><StoryLibrary /></RequireAuth>} />
      <Route path="/stories/:id" element={<RequireAuth><VideoPlayer /></RequireAuth>} />
      <Route path="/stories/:id/remix" element={<RequireAuth><StoryRemix /></RequireAuth>} />

      {/* VR */}
      <Route path="/vr" element={<RequireAuth><VrLibrary /></RequireAuth>} />
      <Route path="/vr/:id/pair" element={<RequireAuth><DevicePairing /></RequireAuth>} />
      <Route path="/vr/:id/briefing" element={<RequireAuth><PreVrBriefing /></RequireAuth>} />
      <Route path="/vr/:id/debrief" element={<RequireAuth><PostVrDebrief /></RequireAuth>} />

      {/* Progress & Care Team */}
      <Route path="/progress" element={<RequireAuth><ProgressDashboard /></RequireAuth>} />
      <Route path="/progress/atec" element={<RequireAuth><AtecAssessment /></RequireAuth>} />
      <Route path="/progress/milestones" element={<RequireAuth><Milestones /></RequireAuth>} />
      <Route path="/progress/messages" element={<RequireAuth><Messaging /></RequireAuth>} />
      <Route path="/progress/reports" element={<RequireAuth><Reports /></RequireAuth>} />

      {/* Settings */}
      <Route path="/settings" element={<Navigate to="/settings/account" replace />} />
      <Route path="/settings/account" element={<RequireAuth><Account /></RequireAuth>} />
      <Route path="/settings/accessibility" element={<RequireAuth><Accessibility /></RequireAuth>} />
      <Route path="/settings/privacy" element={<RequireAuth><Privacy /></RequireAuth>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
