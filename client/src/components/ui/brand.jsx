import { Link } from "react-router-dom";

export default function Brand({ to = "/", compact = false, className = "" }) {
  return (
    <Link to={to} className={`st-brand ${className}`} aria-label="SmartTask home">
      <img className="st-brand-mark" src="/smarttask-ribbon.svg" alt="" />
      {!compact && <span>Smart<span>Task</span></span>}
    </Link>
  );
}
