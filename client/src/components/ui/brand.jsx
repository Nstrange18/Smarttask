import { FiCheck } from "react-icons/fi";
import { Link } from "react-router-dom";

export default function Brand({ to = "/", compact = false, className = "" }) {
  return (
    <Link to={to} className={`st-brand ${className}`} aria-label="SmartTask home">
      <span className="st-brand-mark"><FiCheck aria-hidden="true" strokeWidth={3} /></span>
      {!compact && <span>smart<span>task</span><span className="st-brand-period">.</span></span>}
    </Link>
  );
}
