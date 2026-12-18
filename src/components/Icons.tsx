/**
 * Every icon in Aloud. They are drawn in one colour (whatever the text colour
 * is) with the same line weight, so they read as one set.
 */

type IconProps = { className?: string };

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function Tick({ className = "size-3" }: IconProps) {
  return (
    <svg viewBox="0 0 12 12" className={className} {...line}>
      <path d="M2.5 6.5 5 9l4.5-5.5" />
    </svg>
  );
}

export function Cross({ className = "size-3" }: IconProps) {
  return (
    <svg viewBox="0 0 12 12" className={className} {...line}>
      <path d="m3 3 6 6M9 3 3 9" />
    </svg>
  );
}

export function Mic({ className = "size-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...line} strokeWidth={1.8}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  );
}

export function Play({ className = "size-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path d="M4.5 2.8v10.4a.6.6 0 0 0 .92.5l8.1-5.2a.6.6 0 0 0 0-1L5.42 2.3a.6.6 0 0 0-.92.5Z" fill="currentColor" />
    </svg>
  );
}

/** A small turning ring, for a wait of a second or two. */
export function Spinner({ className = "size-4" }: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
    />
  );
}
