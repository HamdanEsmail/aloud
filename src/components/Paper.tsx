import type { ReactNode } from "react";
import { Ring } from "./Pen";

/**
 * A sheet of lined paper. Anything written on it sits on the blue lines,
 * because every line of text is exactly one line of the paper tall.
 */
export function Paper({
  children,
  className = "",
  tape = false,
  holes = false,
}: {
  children: ReactNode;
  className?: string;
  /** A strip of tape at the top, as if the sheet were stuck to the desk. */
  tape?: boolean;
  /** Punched holes down the margin. The sheet is then tall enough for all three. */
  holes?: boolean;
}) {
  return (
    <div className={`paper ${holes ? "holes" : ""} ${className}`}>
      {tape && <span aria-hidden="true" className="tape" />}
      {children}
    </div>
  );
}

/** A score the way a teacher writes it: big, in red pen, with a ring drawn round it. */
export function Score({
  proven,
  total,
  className = "",
  delay,
}: {
  proven: number;
  total: number;
  /** Set the width and the text size here; the height follows the ring's shape. */
  className?: string;
  delay?: number;
}) {
  return (
    <span
      className={`hand relative inline-grid aspect-[150/104] place-items-center leading-none text-pen ${className}`}
    >
      <span aria-hidden="true">
        {proven}/{total}
      </span>
      <span className="sr-only">
        {proven} out of {total}
      </span>
      <Ring className="absolute inset-0 size-full" delay={delay} />
    </span>
  );
}
