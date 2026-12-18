import type { ReactNode } from "react";
import type { Mark } from "../lib/marks";
import { Cross, Tick } from "./Pen";

/**
 * A learner's words with the examiner's marks on them.
 *
 * This is the picture Aloud is built around. A green stroke is a passage that
 * proved an idea, and the red tick after it carries that idea's number on the
 * list. A pink stroke with a wavy underline is a passage that was wrong, and
 * it gets a red cross and a letter.
 */

/** Tells one mark from another, whichever list it was handed over in. */
const keyOf = (mark: Mark) => `${mark.refId}@${mark.start}`;

export function Marked({
  text,
  marks,
  all,
  active,
  onActive,
  limit,
  caret = false,
  stagger,
}: {
  text: string;
  /** The marks drawn so far. */
  marks: Mark[];
  /**
   * Every mark this passage ends up with. A tick that has not been written yet
   * still gets its room, so no word moves when the marks arrive.
   */
  all?: Mark[];
  /** The row of the list being pointed at; its passage gets an outline. */
  active?: string | null;
  /** Pointing at a passage tells the list which row it belongs to. */
  onActive?: (refId: string | null) => void;
  /** Show only this many characters. Used while an exam is played back. */
  limit?: number;
  /** A blinking block after the last word shown, as if it were being typed. */
  caret?: boolean;
  /** Draw the strokes one after another, this many milliseconds apart. */
  stagger?: number;
}) {
  const cut = limit === undefined ? text.length : Math.max(0, Math.min(limit, text.length));
  const drawn = new Set(marks.map(keyOf));
  const pieces: ReactNode[] = [];
  let cursor = 0;
  let caretPlaced = !caret;

  /**
   * The words from one position to another. Those before the cut are shown.
   * The rest keep their place unseen, so the page is the same size from the
   * first word to the last.
   */
  function words(from: number, to: number, wrap?: (seen: string) => ReactNode): ReactNode[] {
    const seen = text.slice(from, Math.min(to, cut));
    const unseen = text.slice(Math.max(from, cut), to);
    const out: ReactNode[] = [];
    if (seen) out.push(wrap ? wrap(seen) : seen);
    if (!caretPlaced && cut <= to) {
      caretPlaced = true;
      out.push(<span key="caret" aria-hidden="true" className="caret" />);
    }
    if (unseen) {
      out.push(
        <span key={`unseen-${from}`} aria-hidden="true" className="invisible">
          {unseen}
        </span>,
      );
    }
    return out;
  }

  (all ?? marks).forEach((mark, index) => {
    // Two marks can overlap. The later one then starts where the earlier ended.
    const start = Math.max(mark.start, cursor);
    const end = Math.min(Math.max(mark.end, start), text.length);
    if (end <= start) return;
    if (start > cursor) pieces.push(...words(cursor, start));

    const on = drawn.has(keyOf(mark));
    const proven = mark.kind === "proven";
    const Sign = proven ? Tick : Cross;
    const delay = stagger === undefined ? 0 : index * stagger;
    pieces.push(
      <span
        key={`mark-${index}`}
        onMouseEnter={on ? () => onActive?.(mark.refId) : undefined}
        onMouseLeave={on ? () => onActive?.(null) : undefined}
      >
        {words(
          start,
          end,
          on
            ? (seen) => (
                <mark
                  key="stroke"
                  className={`mark ${proven ? "mark-proven" : "mark-wrong"} ${
                    stagger === undefined ? "" : "animate-draw"
                  } ${active === mark.refId ? "mark-active" : ""}`}
                  style={delay ? { animationDelay: `${delay}ms` } : undefined}
                >
                  {seen}
                </mark>
              )
            : undefined,
        )}
        {/* The tick is written once the whole passage is on the page. Until then its place is kept. */}
        {on && end <= cut ? (
          <>
            <span aria-hidden="true" className="tag">
              <Sign className="" delay={delay + 500} />
              {mark.tag}
            </span>
            <span className="sr-only"> ({mark.title}) </span>
          </>
        ) : (
          <span aria-hidden="true" className="tag invisible">
            {mark.tag}
          </span>
        )}
      </span>,
    );
    cursor = end;
  });
  pieces.push(...words(cursor, text.length));

  // An answer with no words yet still shows where the first one will land.
  if (!caretPlaced) pieces.push(<span key="caret" aria-hidden="true" className="caret" />);

  return <>{pieces}</>;
}
