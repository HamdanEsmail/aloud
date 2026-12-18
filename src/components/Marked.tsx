import type { ReactNode } from "react";
import type { Mark } from "../lib/marks";

/**
 * A learner's words with the examiner's highlighter marks on them.
 *
 * This is the picture Aloud is built around. Green is a passage that proved
 * an idea, pink is a passage that was wrong, and the small number or letter
 * after each one points at its row on the marking sheet.
 */
export function Marked({
  text,
  marks,
  active,
  onActive,
  limit,
  stagger,
}: {
  text: string;
  marks: Mark[];
  /** The sheet row being pointed at; its passage gets an outline. */
  active?: string | null;
  /** Pointing at a passage tells the sheet which row it belongs to. */
  onActive?: (refId: string | null) => void;
  /** Show only this many characters. Used while an exam is played back. */
  limit?: number;
  /** Draw the strokes one after another, this many milliseconds apart. */
  stagger?: number;
}) {
  const shown = limit === undefined ? text : text.slice(0, limit);
  const pieces: ReactNode[] = [];
  let cursor = 0;

  marks.forEach((mark, index) => {
    if (mark.start >= shown.length) return;
    // Two marks can overlap. The later one then starts where the earlier ended.
    const start = Math.max(mark.start, cursor);
    const end = Math.min(Math.max(mark.end, start), shown.length);
    if (start > cursor) pieces.push(shown.slice(cursor, start));

    const pen = mark.kind === "proven" ? "mark-proven" : "mark-wrong";
    if (end > start) {
      pieces.push(
        <mark
          key={`mark-${index}`}
          onMouseEnter={() => onActive?.(mark.refId)}
          onMouseLeave={() => onActive?.(null)}
          className={`mark ${pen} ${stagger === undefined ? "" : "animate-draw"} ${
            active === mark.refId ? "mark-active" : ""
          }`}
          style={stagger === undefined ? undefined : { animationDelay: `${index * stagger}ms` }}
        >
          {shown.slice(start, end)}
          {/* The tag sits inside the stroke, so the highlight runs unbroken. */}
          {mark.end <= shown.length && (
            <sup
              aria-label={`(${mark.title})`}
              className={`mark-tag ${mark.kind === "proven" ? "text-proven" : "text-wrong"}`}
            >
              {mark.tag}
            </sup>
          )}
        </mark>,
      );
    }
    cursor = Math.max(cursor, end);
  });
  pieces.push(shown.slice(cursor));

  // During playback the words still to come take up their space unseen, so
  // the page does not jump about as the answer arrives.
  if (shown.length < text.length) {
    pieces.push(
      <span key="to-come" aria-hidden="true" className="invisible">
        {text.slice(shown.length)}
      </span>,
    );
  }

  return <>{pieces}</>;
}
