"use client";

import React, { useEffect, useRef } from "react";
import { useTheme } from "@/components/ThemeProvider";

/**
 * Interactive 60FPS Achromatic Optical Dot-Field Canvas.
 * Renders a restrained Swiss matrix of micro-points that softly breathe
 * and illuminate/deflect in response to cursor physics (monochrome silver/graphite).
 * Automatically respects prefers-reduced-motion and pauses when tab is hidden.
 */
export default function KineticFieldCanvas({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let pointerX = -9999;
    let pointerY = -9999;
    let smoothX = -9999;
    let smoothY = -9999;
    let isPointerInside = false;

    const SPACING = 34;
    const RADIUS_INFLUENCE = 190;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      if (isPointerInside) {
        if (smoothX < -1000) {
          smoothX = pointerX;
          smoothY = pointerY;
        } else {
          smoothX += (pointerX - smoothX) * 0.14;
          smoothY += (pointerY - smoothY) * 0.14;
        }
      } else {
        smoothX = -9999;
        smoothY = -9999;
      }

      const isDark = theme === "dark";
      const baseRgb = isDark ? "255,255,255" : "15,15,15";
      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;
      const offsetX = (width - (cols - 1) * SPACING) * 0.5;
      const offsetY = (height - (rows - 1) * SPACING) * 0.5;
      const t = prefersReduced ? 0 : time * 0.00055;

      // Soft radial optical halo following pointer
      if (isPointerInside && smoothX > -1000) {
        const grad = ctx.createRadialGradient(
          smoothX,
          smoothY,
          0,
          smoothX,
          smoothY,
          RADIUS_INFLUENCE * 1.45
        );
        grad.addColorStop(0, `rgba(${baseRgb}, ${isDark ? 0.055 : 0.035})`);
        grad.addColorStop(1, `rgba(${baseRgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = offsetX + c * SPACING;
          const by = offsetY + r * SPACING;

          // Edge vignette fade so grid melts seamlessly into canvas
          const nx = (bx / width - 0.5) * 2;
          const ny = (by / height - 0.42) * 2;
          const edgeDist = Math.sqrt(nx * nx * 0.85 + ny * ny * 1.15);
          const edgeFade = Math.max(0, 1 - Math.pow(edgeDist, 1.9));
          if (edgeFade <= 0.02) continue;

          // Subtle harmonic surface wave
          const wave = Math.sin(c * 0.28 + t * 2.2) * Math.cos(r * 0.26 - t * 1.6);

          let dx = 0;
          let dy = 0;
          let boost = 0;

          if (smoothX > -1000) {
            const vx = bx - smoothX;
            const vy = by - smoothY;
            const dist = Math.sqrt(vx * vx + vy * vy);
            if (dist < RADIUS_INFLUENCE && dist > 0.001) {
              const force = Math.pow(1 - dist / RADIUS_INFLUENCE, 2);
              dx = (vx / dist) * force * 9.5;
              dy = (vy / dist) * force * 9.5;
              boost = force;
            }
          }

          const alpha =
            edgeFade *
            ((isDark ? 0.14 : 0.12) + wave * 0.04 + boost * (isDark ? 0.52 : 0.42));
          const dotSize = 0.95 + boost * 1.15 + Math.max(0, wave) * 0.25;

          ctx.fillStyle = `rgba(${baseRgb}, ${Math.min(0.85, Math.max(0.02, alpha))})`;
          ctx.beginPath();
          ctx.arc(bx + dx, by + dy, dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReduced && !document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
        pointerX = x;
        pointerY = y;
        isPointerInside = true;
      } else {
        isPointerInside = false;
      }
    };

    const handlePointerLeave = () => {
      isPointerInside = false;
    };

    const handleVisibility = () => {
      if (!document.hidden && !prefersReduced) {
        cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    resize();
    if (prefersReduced) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
