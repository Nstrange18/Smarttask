import { AnimatePresence, motion as Motion, useReducedMotion } from "motion/react";
import { FiMoon, FiSun } from "react-icons/fi";
import Button from "./button.jsx";
import useTheme from "../../hooks/useTheme.js";

export default function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  const reduced = useReducedMotion();
  return (
    <Button variant="ghost" className="st-icon-button st-theme-button" onClick={toggleTheme}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      <AnimatePresence mode="wait" initial={false}>
        <Motion.span key={theme} initial={reduced ? false : { scale: .7, rotate: -35, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={reduced ? undefined : { scale: .7, rotate: 35, opacity: 0 }} transition={{ duration: .14 }}>
          {dark ? <FiSun size={19} aria-hidden="true" /> : <FiMoon size={19} aria-hidden="true" />}
        </Motion.span>
      </AnimatePresence>
    </Button>
  );
}
