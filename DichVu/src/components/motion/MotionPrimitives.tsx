"use client";

import React from "react";
import { motion, useScroll, useSpring, type HTMLMotionProps } from "framer-motion";

export const EASE_EXPO = [0.16, 1, 0.3, 1] as const;

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 440,
  damping: 34,
  mass: 0.72,
};

export const SPRING_GENTLE = {
  type: "spring" as const,
  stiffness: 260,
  damping: 30,
  mass: 0.95,
};

/**
 * Pure GPU cursor-tracking optical spotlight container (monochrome light falloff).
 * Updates CSS variables directly on the DOM node — zero React re-renders.
 */
export function SpotlightCard({
  children,
  className = "",
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty("--spot-x", `${x}px`);
    e.currentTarget.style.setProperty("--spot-y", `${y}px`);
    rest.onMouseMove?.(e);
  };

  return (
    <div
      {...rest}
      onMouseMove={handleMouseMove}
      className={`spotlight-card ${className}`}
    >
      {children}
    </div>
  );
}

interface ScrollRevealProps extends HTMLMotionProps<"div"> {
  delay?: number;
  y?: number;
  children: React.ReactNode;
}

export function ScrollReveal({
  children,
  delay = 0,
  y = 18,
  className = "",
  ...rest
}: ScrollRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.55, delay, ease: EASE_EXPO }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface TextMaskLineProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Editorial masked headline reveal — slides sculptural typography from behind baseline clip.
 */
export function TextMaskLine({
  children,
  delay = 0,
  className = "",
}: TextMaskLineProps) {
  return (
    <span className={`block overflow-hidden pb-1.5 -mb-1.5 ${className}`}>
      <motion.span
        className="block"
        initial={{ y: "108%", opacity: 0.15 }}
        animate={{ y: "0%", opacity: 1 }}
        transition={{ duration: 0.72, delay, ease: EASE_EXPO }}
      >
        {children}
      </motion.span>
    </span>
  );
}

/**
 * Razor-thin monochrome GPU scroll progress hair pinned at top of viewport.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[1.5px] origin-left z-50 bg-foreground/85 pointer-events-none"
    />
  );
}
