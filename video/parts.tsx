import type { CSSProperties, ReactNode } from "react";
import { ease, inked, mix, prog } from "./lib";
import { CAPTIONS } from "./timeline";

/**
 * Pieces more than one scene uses: the caption strip, red handwriting that
 * writes itself, and the phone.
 */

/** The caption for this moment, on a strip of paper at the foot of the stage. */
export function Caption({ t }: { t: number }) {
  const line = CAPTIONS.find((caption) => t >= caption.from && t < caption.to + 260);
  if (!line) return null;

  const arriving = ease.out(prog(t, line.from, 340));
  const leaving = ease.in(prog(t, line.to, 260));
  // Every other caption leans the other way, so the strip never looks printed on.
  const lean = CAPTIONS.indexOf(line) % 2 === 0 ? -0.7 : 0.6;
  const swipe = ease.out(prog(t, line.from + 380, 480));

  return (
    <div className="cap-wrap">
      <p
        key={line.from}
        className="cap"
        style={{
          opacity: arriving * (1 - leaving),
          transform: `translateY(${mix(34, 0, arriving) + leaving * 18}px) rotate(${lean}deg)`,
        }}
      >
        {line.text.split("*").map((part, index) =>
          index % 2 === 1 ? (
            <span key={index} className="cap-hl" style={{ backgroundSize: `${swipe * 100}% 80%` }}>
              {part}
            </span>
          ) : (
            part
          ),
        )}
      </p>
    </div>
  );
}

/** Red handwriting that is written from left to right, starting at `at`. */
export function Scrawl({
  t,
  at,
  dur = 650,
  size,
  style,
  children,
}: {
  t: number;
  at: number;
  dur?: number;
  /** Text size in pixels. */
  size: number;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <span className="scrawl" style={{ fontSize: size, clipPath: inked(t, at, dur), ...style }}>
      {children}
    </span>
  );
}

/** A phone lying on the desk. Its screen shows `children` at half size. */
export function Phone({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  return (
    <div className="phone" style={style}>
      <div className="phone-screen">
        <div style={{ zoom: 0.5 }}>{children}</div>
      </div>
    </div>
  );
}
