import { createElement } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { FiClock, FiSun, FiGrid, FiCheckSquare, FiColumns, FiCalendar, FiUser, FiSettings, FiLogOut, FiArrowUpRight, FiChevronsLeft, FiChevronsRight } from "react-icons/fi";
import { motion as Motion } from "motion/react";
import Button from "../components/ui/button.jsx";
import Brand from "../components/ui/brand.jsx";

const navigation = [
  { name: "Overview", to: "/dashboard", icon: FiGrid, end: true },
  { name: "Today", to: "/dashboard/today", icon: FiSun },
  { name: "My tasks", to: "/dashboard/tasks", icon: FiCheckSquare },
  { name: "Board", to: "/dashboard/board", icon: FiColumns },
  { name: "Calendar", to: "/dashboard/calendar", icon: FiCalendar },
  { name: "Overdue", to: "/dashboard/overdue", icon: FiClock },
  { name: "Profile", to: "/dashboard/profile", icon: FiUser },
  { name: "Settings", to: "/dashboard/settings", icon: FiSettings },
];

export default function Sidebar({ compact = false, onToggle, onNavigate, onSignOut, mobile = false }) {
  const navigate = useNavigate();
  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    onSignOut();
    onNavigate?.();
    navigate("/", { replace: true });
  }
  return (
    <div className={`st-sidebar-inner ${compact ? "is-compact" : ""}`}>
      <div className="st-sidebar-brand">
        <Brand to="/dashboard" compact={compact} />
        {!mobile && <Button variant="ghost" aria-label={compact ? "Expand sidebar" : "Collapse sidebar"} title={compact ? "Expand sidebar" : "Collapse sidebar"} className="st-collapse" onClick={onToggle}>{compact ? <FiChevronsRight /> : <FiChevronsLeft />}</Button>}
      </div>
      {!compact && <div className="st-nav-label">Workspace</div>}
      <nav aria-label={mobile ? "Mobile workspace navigation" : "Workspace navigation"} className="st-sidebar-nav">
        {navigation.map(({ name, to, icon: Icon, end }) => (
          <NavLink to={to} end={end} key={to} onClick={onNavigate} className={({ isActive }) => `st-nav-link ${isActive ? "is-active" : ""}`} aria-label={name} title={compact ? name : undefined}>
            {({ isActive }) => <>
              {isActive && <Motion.span className="st-nav-indicator" layoutId={mobile ? "mobile-nav" : "desktop-nav"} transition={{ type: "spring", stiffness: 430, damping: 35 }} />}
              {createElement(Icon, { size: 19, "aria-hidden": true })}
              {!compact && <span>{name}</span>}
            </>}
          </NavLink>
        ))}
      </nav>
      <div className="st-sidebar-bottom">
        <Link to="/" className="st-nav-link" onClick={onNavigate} aria-label="Visit website" title="Visit website">
          <FiArrowUpRight size={19} aria-hidden="true" />{!compact && <span>Visit website</span>}
        </Link>
        <Button variant="ghost" className="st-nav-link st-sign-out" onClick={logout} aria-label="Sign out" title="Sign out">
          <FiLogOut size={19} aria-hidden="true" />{!compact && <span>Sign out</span>}
        </Button>
      </div>
    </div>
  );
}
