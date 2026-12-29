import { Navigate } from "react-router-dom";

export default function Protection({ children }) {
  return localStorage.getItem("token") ? children : <Navigate to="/login" replace />;
}
