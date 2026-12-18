import { findQuote } from "../../convex/lib/quotes";
import type { Session } from "./types";

/**
 * Where the examiner's marks sit in what the learner said.
 *
 * The backend stores, for each verdict, the exact words it was based on and
 * which answer they came from. This file finds those words in the answer so
 * the page can draw a highlighter stroke over them.
 */

export type Mark = {
  /** Character positions in the answer. */
  start: number;
  end: number;
  kind: "proven" | "wrong";
  /** Shown after the passage: an idea's number, or a mistake's letter. */
  tag: string;
  /** The row on the marking sheet this passage belongs to. */
  refId: string;
  /** Read out by screen readers in place of the tick or cross. */
  title: string;
  /** The name of the idea or the mistake. */
  label: string;
  /** What the examiner wrote about the passage, if anything. */
  note: string | null;
};

const LETTERS = "abcdefghij";

/** The name of a mistake's row on the sheet, kept apart from the ideas' ids. */
export function mistakeRef(id: string): string {
  return `mistake:${id}`;
}

export function mistakeLetter(index: number): string {
  return LETTERS[index] ?? "?";
}

function locate(text: string, quote: string): { start: number; end: number } | null {
  // The stored quote was cut out of this answer, so it is normally found as is.
  const at = text.indexOf(quote);
  if (at >= 0) return { start: at, end: at + quote.length };
  const match = findQuote(text, quote, 1);
  return match ? { start: match.start, end: match.end } : null;
}

/** The marks on one answer, in the order they appear in the text. */
export function marksFor(
  session: Pick<Session, "concepts" | "flags">,
  round: number,
  text: string,
): Mark[] {
  const marks: Mark[] = [];

  session.concepts.forEach((idea, index) => {
    if (idea.round !== round || !idea.quote) return;
    if (idea.status !== "proven" && idea.status !== "wrong") return;
    const where = locate(text, idea.quote);
    if (!where) return;
    marks.push({
      ...where,
      kind: idea.status,
      tag: String(index + 1),
      refId: idea.id,
      title: `Idea ${index + 1}, ${idea.status === "proven" ? "explained" : "not quite right"}: ${idea.label}`,
      label: idea.label,
      note: idea.note,
    });
  });

  session.flags.forEach((flag, index) => {
    if (flag.round !== round) return;
    const where = locate(text, flag.quote);
    if (!where) return;
    marks.push({
      ...where,
      kind: "wrong",
      tag: mistakeLetter(index),
      refId: mistakeRef(flag.id),
      title: `Mistake ${mistakeLetter(index)}: ${flag.label}`,
      label: flag.label,
      note: flag.note ?? null,
    });
  });

  return marks.sort((a, b) => a.start - b.start || b.end - a.end);
}
