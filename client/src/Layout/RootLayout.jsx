import { Outlet, Link, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { FiMenu, FiX, FiPlus } from "react-icons/fi";
import Sidebar from "../component/Sidebar";
import Brand from "../components/ui/brand.jsx";
import Button from "../components/ui/button.jsx";
import ThemeButton from "../components/ui/theme-button.jsx";

export default function RootLayout({ user, onSignOut }) {
  const [compact, setCompact] = useState(() => localStorage.getItem("smarttask-sidebar") === "compact");
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawer = useRef(null);
  const menuButton = useRef(null);
  const location = useLocation();
  const overdue = location.pathname === "/dashboard/overdue";
  const today = location.pathname === "/dashboard/today";
  const board = location.pathname === "/dashboard/board";
  const calendar = location.pathname === "/dashboard/calendar";
  const isTaskScreen = today || board || calendar || overdue || location.pathname === "/dashboard" || location.pathname.startsWith("/dashboard/tasks");
  const initials = (user?.name || "User").trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join("");

  useEffect(() => { localStorage.setItem("smarttask-sidebar", compact ? "compact" : "expanded"); }, [compact]);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    const dialog = drawer.current;
    if (mobileOpen && !dialog.open) dialog.showModal();
    else if (!mobileOpen && dialog.open) dialog.close();
  }, [mobileOpen]);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 900px)");
    function handleResize() { if (query.matches) setMobileOpen(false); }
    query.addEventListener("change", handleResize);
    return () => query.removeEventListener("change", handleResize);
  }, []);

  return (
    <div className={`st-shell ${compact ? "st-shell-compact" : ""}`}>
      <a href="#workspace-main" className="st-skip">Skip to content</a>
      <aside className="st-desktop-sidebar"><Sidebar compact={compact} onToggle={() => setCompact(value => !value)} onSignOut={onSignOut} /></aside>
      <dialog ref={drawer} className="st-mobile-drawer" aria-label="Workspace menu"
        onCancel={event => { event.preventDefault(); setMobileOpen(false); }}
        onClose={() => { setMobileOpen(false); menuButton.current?.focus(); }}
        onClick={event => { if (event.target === drawer.current) setMobileOpen(false); }}>
        <div className="st-drawer-panel">
          <Button variant="ghost" className="st-drawer-close st-icon-button" aria-label="Close menu" onClick={() => setMobileOpen(false)}><FiX size={22} /></Button>
          <Sidebar mobile onNavigate={() => setMobileOpen(false)} onSignOut={onSignOut} />
        </div>
      </dialog>
      <div className="st-shell-main">
        <header className="st-workspace-header">
          <div className="st-workspace-header-left">
            <Button ref={menuButton} variant="ghost" className="st-mobile-menu st-icon-button" aria-label="Open menu" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><FiMenu size={22} /></Button>
            <span className="st-mobile-brand"><Brand to="/dashboard" /></span>
            <span className="st-desktop-crumb">Workspace <span>/</span> {today ? "Today" : board ? "Board" : calendar ? "Calendar" : overdue ? "Overdue" : isTaskScreen ? (location.pathname === "/dashboard" ? "Overview" : "My tasks") : location.pathname.endsWith("profile") ? "Profile" : "Settings"}</span>
          </div>
          <div className="st-workspace-header-actions">
            {!isTaskScreen && <Link className="st-button st-button-primary st-header-new" to="/dashboard/tasks/new"><FiPlus size={16} /> <span>New task</span></Link>}
            <ThemeButton />
            <Link className="st-avatar-link" to="/dashboard/profile" aria-label="Your profile" title="Your profile">
              {user?.profilePic ? <img src={user.profilePic} alt="" /> : <span>{initials}</span>}
            </Link>
          </div>
        </header>
        <main className="st-workspace-main" id="workspace-main" tabIndex={-1}><Outlet /></main>
      </div>
    </div>
  );
}
