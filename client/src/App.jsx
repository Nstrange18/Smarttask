import "./App.css";
import "./design-system.css";
import { MotionConfig } from "motion/react";
import Toaster from "./components/ui/sonner.jsx";
import { motionSettings } from "./lib/motion.js";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { lazy, Suspense, useState } from "react";
import RootLayout from "./Layout/RootLayout";
import Protection from "./component/Protection/Protection";
import ThemeProvider from "./Provider/ThemeProvider";

const TaskList = lazy(() => import("./pages/TaskList"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));

function readUser() {
  try {
    return JSON.parse(localStorage.getItem("user")) || null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(readUser);
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user" transition={{ duration: motionSettings.settle, ease: motionSettings.ease }}>
        <BrowserRouter>
          <Suspense fallback={<main role="status" className="p-8 text-center">Loading SmartTask…</main>}>
            <Routes>
          <Route path="/login" element={<Login setUser={setUser} />} />
          <Route path="/signup" element={<Signup setUser={setUser} />} />
          <Route path="/" element={<Protection><RootLayout /></Protection>}>
            <Route index element={<TaskList />} />
            <Route path="tasks" element={<TaskList key="create" initialCreateOpen />} />
            <Route path="profile" element={<Profile user={user || {}} setUser={setUser} />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </MotionConfig>
    </ThemeProvider>
  );
}
