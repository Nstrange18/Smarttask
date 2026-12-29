import "./App.css";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import TaskList from "./pages/TaskList";
import RootLayout from "./Layout/RootLayout";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Protection from "./component/Protection/Protection";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import ThemeProvider from "./Provider/ThemeProvider";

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
      <BrowserRouter>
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
      </BrowserRouter>
    </ThemeProvider>
  );
}
