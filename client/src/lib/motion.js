export const motionSettings = {
  quick: 0.16,
  settle: 0.28,
  reveal: 0.38,
  ease: [0.22, 1, 0.36, 1],
  spring: { type: "spring", stiffness: 440, damping: 28, mass: 0.65 },
  hover: { scale: 1.025, y: -1 },
  tap: { scale: 0.95 },
};

export const cardVariants = {
  initial: { opacity: 0, y: 8, scale: 0.99 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -5, scale: 0.97 },
};
