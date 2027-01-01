import "./App.css";
import "./design-system.css";
import "./smarttask.css";
import { MotionConfig } from "motion/react";
import Toaster from "./components/ui/sonner.jsx";
import { motionSettings } from "./lib/motion.js";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense, useState } from "react";
import RootLayout from "./Layout/RootLayout";
import Protection from "./component/Protection/Protection";
import ThemeProvider from "./Provider/ThemeProvider";
import { isLocalDemo, demoUser } from "./lib/demo.js";

const Landing = lazy(() => import("./pages/Landing"));
const TaskList = lazy(() => import("./pages/TaskList"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));

function readUser() {
  if (isLocalDemo) return localStorage.getItem("token") ? demoUser : null;
  try { return JSON.parse(localStorage.getItem("user")) || null; }
  catch { return null; }
}

export default function App() {
  const [user, setUser] = useState(readUser);
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user" transition={{ duration: motionSettings.settle, ease: motionSettings.ease }}>
        <BrowserRouter>
          {isLocalDemo && <div className="st-demo-banner">Local demo · Sample data only · Changes reset on reload</div>}
          <Suspense fallback={<main role="status" className="st-page-loading">Loading SmartTask…</main>}>
            <Routes>
              <Route path="/" element={<Landing user={user} setUser={setUser} />} />
              <Route path="/login" element={isLocalDemo ? <Navigate to="/" replace /> : <Login setUser={setUser} />} />
              <Route path="/signup" element={isLocalDemo ? <Navigate to="/" replace /> : <Signup setUser={setUser} />} />
              <Route path="/dashboard" element={<Protection><RootLayout user={user} onSignOut={() => setUser(null)} /></Protection>}>
                <Route index element={<TaskList key="overview" user={user} />} />
                <Route path="tasks" element={<TaskList key="tasks" user={user} view="tasks" />} />
                <Route path="today" element={<TaskList key="today" user={user} view="today" />} />
                <Route path="board" element={<TaskList key="board" user={user} view="board" />} />
                <Route path="calendar" element={<TaskList key="calendar" user={user} view="calendar" />} />
                <Route path="overdue" element={<TaskList key="overdue" user={user} view="overdue" />} />
                <Route path="tasks/new" element={<TaskList key="new" user={user} view="tasks" initialCreateOpen />} />
                <Route path="profile" element={<Profile user={user || {}} setUser={setUser} />} />
                <Route path="settings" element={<Settings />} />
              </Route>
              <Route path="/tasks" element={<Navigate to="/dashboard/tasks/new" replace />} />
              <Route path="/profile" element={<Navigate to="/dashboard/profile" replace />} />
              <Route path="/settings" element={<Navigate to="/dashboard/settings" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </MotionConfig>
    </ThemeProvider>
  );
}
