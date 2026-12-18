/**
 * The few icons that are not drawn by the examiner's pen (those live in
 * Pen.tsx). They take the colour of the text around them.
 */

type IconProps = { className?: string };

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
