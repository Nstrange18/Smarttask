import { motion as Motion, useReducedMotion } from "motion/react";
import { motionSettings } from "../../lib/motion.js";

// Shared shadcn-style button API, with a deliberately quick tactile spring.
const variants = {
  primary: "st-button st-button-primary",
  secondary: "st-button st-button-secondary",
  destructive: "st-button st-button-destructive",
  ghost: "st-button st-button-ghost",
  custom: "",
};
export default function Button({ variant = "custom", className = "", disabled, type = "button", children, ...props }) {
  const reduced = useReducedMotion();
  return (
    <Motion.button
      type={type}
      disabled={disabled}
      className={`st-motion-button ${variants[variant]} ${className}`}
      whileHover={disabled || reduced ? undefined : motionSettings.hover}
      whileTap={disabled || reduced ? undefined : motionSettings.tap}
      transition={motionSettings.spring}
      {...props}
    >
      {children}
    </Motion.button>
  );
}
