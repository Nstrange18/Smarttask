import { useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import useTheme from "../hooks/useTheme";
import Button from "../components/ui/button.jsx";

export default function PasswordInput({ label, name, register, value, onChange, autoComplete }) {
  const [showPassword, setShowPassword] = useState(false);
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const field = register || { value: value ?? "", onChange };
  return (
    <div className={`flex items-center w-full mb-2 rounded-lg px-2 border ${isDark ? "border-accent bg-[#0f111a]" : "border-gray-300 bg-white"}`}>
      <input
        {...field}
        type={showPassword ? "text" : "password"}
        name={name}
        aria-label={label}
        placeholder={label}
        autoComplete={autoComplete || (name.toLowerCase().includes("new") || name.toLowerCase().includes("confirm") ? "new-password" : "current-password")}
        className={`w-full min-w-0 p-3 border-none focus:outline-none ${isDark ? "bg-transparent text-white placeholder:text-gray-400" : "bg-transparent text-gray-800 placeholder:text-gray-500"}`}
      />
      <Button type="button" aria-label={`${showPassword ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-pressed={showPassword}
        onClick={() => setShowPassword(prev => !prev)} className="shrink-0 p-2 rounded">
        {showPassword ? <FiEyeOff size={20} aria-hidden="true" /> : <FiEye size={20} aria-hidden="true" />}
      </Button>
    </div>
  );
}
