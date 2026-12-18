import type { CSSProperties } from "react";

/**
 * Everything the examiner draws by hand: ticks, crosses, the ring around a
 * score, an underline, an arrow.
 *
 * Each one is a short line drawing in whatever colour the text around it has.
 * The ones with the `ink` class are drawn stroke by stroke when they appear;
 * `delay` (in milliseconds) holds a stroke back, so several can arrive one
 * after another.
 */

type PenProps = { className?: string; delay?: number };

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function wait(delay: number | undefined): CSSProperties | undefined {
  return delay ? ({ "--delay": `${delay}ms` } as CSSProperties) : undefined;
}

export function Tick({ className = "size-5", delay }: PenProps) {
  return (
    <svg
      viewBox="0 0 18 16"
      aria-hidden="true"
      className={`ink overflow-visible ${className}`}
      style={wait(delay)}
    >
      <path
        pathLength={1}
        d="M2 9c1.5 1.3 2.8 3 3.6 5.2C7.8 8.6 11.4 4.2 16 1.6"
        strokeWidth={2.4}
        {...stroke}
      />
    </svg>
  );
}

export function Cross({ className = "size-5", delay }: PenProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`ink overflow-visible ${className}`}
      style={wait(delay)}
    >
      <path pathLength={1} d="M3 3.4c3 2.7 6.3 6 9.6 9.4" strokeWidth={2.4} {...stroke} />
      <path pathLength={1} d="M12.8 3c-3.2 3-6.4 6.4-9.6 10" strokeWidth={2.4} {...stroke} />
    </svg>
  );
}

/** The ring a teacher draws around a score. */
export function Ring({ className = "", delay }: PenProps) {
  return (
    <svg
      viewBox="0 0 150 104"
      aria-hidden="true"
      className={`ink overflow-visible ${className}`}
      style={wait(delay)}
    >
      <path
        pathLength={1}
        d="M78 8C30 4 6 30 8 56c3 30 44 44 86 40 38-4 54-28 48-52C136 20 104 4 62 12"
        strokeWidth={3.5}
        {...stroke}
      />
    </svg>
  );
}

/** A quick underline, stretched to the width of whatever it sits under. */
export function Underline({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true" className={className}>
      <path
        d="M2 8C20 2 34 11 52 6S86 3 118 7"
        strokeWidth={3}
        vectorEffect="non-scaling-stroke"
        {...stroke}
      />
    </svg>
  );
}

/** A curved arrow pointing down and to the left. */
export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 56" aria-hidden="true" className={`overflow-visible ${className}`}>
      <path d="M84 4C78 30 52 46 10 44" strokeWidth={3} {...stroke} />
      <path d="M24 32 9 44l16 9" strokeWidth={3} {...stroke} />
    </svg>
  );
}

/** A short arrow pointing left, with a wobble in it. */
export function ArrowLeft({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 28" aria-hidden="true" className={`overflow-visible ${className}`}>
      <path d="M61 9C46 3 30 23 5 15" strokeWidth={3} {...stroke} />
      <path d="M16 5 4 15l14 8" strokeWidth={3} {...stroke} />
    </svg>
  );
}

/** A square drawn freehand, for a tick to go in. */
export function Box({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={className}>
      <path
        d="M3.2 3.6C7.8 3 12.6 2.9 16.9 3.4c.5 4.4.5 8.9-.1 13.3-4.5.6-9.1.5-13.4-.1C2.9 12.2 2.8 7.9 3.2 3.6Z"
        strokeWidth={1.6}
        {...stroke}
      />
    </svg>
  );
}

/**
 * The two filters the page's rough edges come from. One copy sits on each
 * page; the highlighter swipe and the rubber stamp point at them by name.
 */
export function Roughness() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute">
      <defs>
        <filter id="rough" x="-6%" y="-25%" width="112%" height="150%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="inky" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="9" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" />
        </filter>
      </defs>
    </svg>
  );
}
