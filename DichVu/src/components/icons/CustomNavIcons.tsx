import React from "react";

interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  className?: string;
}

// 1. Tất cả sản phẩm: Modular 4-Block Grid (Linear / Raycast Workspace style)
export function CustomIconCatalog({ size = 15, className = "", ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="11" y="2.5" width="6.5" height="6.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="2.5" y="11" width="6.5" height="6.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="11" y="11" width="6.5" height="6.5" rx="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

// 2. Kiếm Tiền CTV: Interlocking Revenue Flow Token (Fintech / Node Partnership)
export function CustomIconAffiliate({ size = 15, className = "", ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <circle cx="7.5" cy="10" r="5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12.5" cy="10" r="5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 7.2a4.9 4.9 0 0 1 0 5.6" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.25" />
    </svg>
  );
}

// 3. Prompt AI Master: Prompt CLI Frame & Cursor Studio (Editor command aperture)
export function CustomIconPromptMaster({ size = 15, className = "", ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <rect x="2.5" y="3.5" width="15" height="13" rx="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 7.5L9 10l-3 2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="11" y1="13" x2="14.5" y2="13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

// 4. Cấu Hình API Claude: Anthropic Neural Bridge & Connection Socket
export function CustomIconClaudeApi({ size = 15, className = "", ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <circle cx="10" cy="10" r="3.5" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 2.5v4M10 13.5v4M2.5 10h4M13.5 10h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="10" cy="2.5" r="1" fill="currentColor" />
      <circle cx="10" cy="17.5" r="1" fill="currentColor" />
      <circle cx="2.5" cy="10" r="1" fill="currentColor" />
      <circle cx="17.5" cy="10" r="1" fill="currentColor" />
    </svg>
  );
}

// 5. Kích Hoạt App ChatGPT: 1-Click App Launcher Window & Flash Bolt
export function CustomIconChatGptHelper({ size = 15, className = "", ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <rect x="2.5" y="3" width="15" height="14" rx="3" stroke="currentColor" strokeWidth="1.5" />
      <line x1="2.5" y1="7" x2="17.5" y2="7" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.6" />
      <path
        d="M10.8 8.5L8.5 12h2.8L9.8 15.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.2"
      />
    </svg>
  );
}

// 6. Check Quota Claude / Cursor: Precision Quota Tachometer Dial Gauge
export function CustomIconUsageGauge({ size = 15, className = "", ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <path d="M3.5 14a7 7 0 1 1 13 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M10 10l2.6-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="10" cy="10" r="1.5" fill="currentColor" />
    </svg>
  );
}

// 7. Check Quota Codex: Telemetry Token Balance Ledger & Bar Chart
export function CustomIconCodexUsage({ size = 15, className = "", ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <rect x="2.5" y="3.5" width="15" height="13" rx="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 13V11M9 13V8.5M12 13V6.5M15 13V10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
