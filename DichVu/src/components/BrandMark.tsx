import React, { useId } from "react";

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Pure Monochrome Architectural Monogram for Kho DEE V2.
 * Uses React useId() so multiple hidden/visible instances never collide on gradient IDs.
 */
export default function BrandMark({ size = 32, className = "" }: BrandMarkProps) {
  const uid = useId().replace(/:/g, "");
  const chassisId = `khodee_mono_bg_${uid}`;
  const bevelId = `khodee_mono_bevel_${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={chassisId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1C1C1C" />
          <stop offset="100%" stopColor="#090909" />
        </linearGradient>
        <linearGradient id={bevelId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      {/* Monolith Matte Obsidian Frame */}
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="9.5"
        fill={`url(#${chassisId})`}
        stroke={`url(#${bevelId})`}
        strokeWidth="1.25"
      />

      {/* Sculptural D Architectural Cut */}
      <path
        d="M12.5 11.25H20.4C25.35 11.25 28.75 14.75 28.75 20C28.75 25.25 25.35 28.75 20.4 28.75H12.5V11.25ZM16.35 14.75V25.25H20.1C23.1 25.25 24.85 23.3 24.85 20C24.85 16.7 23.1 14.75 20.1 14.75H16.35Z"
        fill="#F5F5F5"
      />

      {/* Precision Core Index Dot */}
      <rect x="18.35" y="18.35" width="3.3" height="3.3" rx="0.8" fill="#A3A3A3" />
    </svg>
  );
}
