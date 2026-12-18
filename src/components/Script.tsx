import type { ReactNode } from "react";
import type { Mark } from "../lib/marks";
import { asSentence } from "../lib/text";
import { Marked } from "./Marked";
import { Paper } from "./Paper";
import { Cross } from "./Pen";

/**
 * One page of the exam: the question, the answer typed out under it, and the
 * examiner's marks and comments on top, in red pen.
 */
export function Page({
  number,
  question,
  by,
  text,
  marks,
  all,
  active,
  onActive,
  limit,
  caret,
  stagger,
  corner,
  children,
  className,
  tape,
  holes,
}: {
  number: number;
  question: string;
  /** Whose answer this is and how it was given, pencilled in above it. */
  by: string;
  text: string;
  /** The marks drawn so far. */
  marks: Mark[];
  /**
   * Every mark this page ends up with. During playback the examiner's
   * comments are given their room from the start, so the page keeps its size.
   */
  all?: Mark[];
  active?: string | null;
  onActive?: (refId: string | null) => void;
  limit?: number;
  caret?: boolean;
  stagger?: number;
  /** Something for the top right corner, such as the score. */
  corner?: ReactNode;
  /** Written under the answer, after the examiner's comments. */
  children?: ReactNode;
  className?: string;
  tape?: boolean;
  holes?: boolean;
}) {
  const drawn = new Set(marks.map((mark) => mark.refId));
  const slips = (all ?? marks).filter((mark) => mark.kind === "wrong");

  return (
    <Paper className={className} tape={tape} holes={holes}>
      {corner}
      <p className="font-bold">
        Q{number}. {question}
      </p>
      <p className="hand text-[1.4rem] text-pencil">{by}</p>
      <p>
        <Marked
          text={text}
          marks={marks}
          all={all}
          active={active}
          onActive={onActive}
          limit={limit}
          caret={caret}
          stagger={stagger}
        />
      </p>

      {/* What the examiner wrote about each mistake, the way a teacher would under the answer. */}
      {slips.length > 0 && (
        <div className="mt-[var(--rule)]">
          {slips.map((mark) =>
            drawn.has(mark.refId) ? (
              <p key={mark.refId} className="hand animate-rise text-[1.5rem] text-pen">
                <Cross className="mr-1 inline-block size-[0.6em]" />
                {mark.tag}
                <span className="sr-only">:</span> {asSentence(mark.note ?? mark.label)}
              </p>
            ) : (
              <p key={mark.refId} aria-hidden="true" className="hand invisible text-[1.5rem]">
                {mark.tag} {asSentence(mark.note ?? mark.label)}
              </p>
            ),
          )}
        </div>
      )}
      {children}
    </Paper>
  );
}

/**
 * A few words in the examiner's hand at the foot of a page, for while an
 * answer is being read. It sits in the page's bottom margin, so the page does
 * not change size when it comes and goes.
 */
export function Reading({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="hand absolute right-5 bottom-0 text-[1.5rem] text-pen">
      {children}
      <span aria-hidden="true" className="animate-blink">
        …
      </span>
    </p>
  );
}
