import type { ReactNode } from "react";
import { looks } from "../lib/looks";
import type { Mark } from "../lib/marks";
import { Marked } from "./Marked";
import { Turn } from "./Shell";

/**
 * One question and its answer, set out like a page of a script: who is
 * speaking in the margin, their words beside it, the examiner's marks on top.
 */
export function Exchange({
  question,
  questionNote,
  speaker,
  speakerNote,
  text,
  marks,
  active,
  onActive,
  limit,
  stagger,
  children,
}: {
  question: string;
  questionNote?: string;
  speaker: string;
  speakerNote?: string;
  text: string;
  marks: Mark[];
  active?: string | null;
  onActive?: (refId: string | null) => void;
  limit?: number;
  stagger?: number;
  /** Shown under the answer, for example the "being marked" bar. */
  children?: ReactNode;
}) {
  return (
    <div className="space-y-5">
      <Turn who="Examiner" sub={questionNote}>
        <p className={looks.question}>{question}</p>
      </Turn>
      <Turn who={speaker} sub={speakerNote}>
        <p className={looks.words}>
          <Marked
            text={text}
            marks={marks}
            active={active}
            onActive={onActive}
            limit={limit}
            stagger={stagger}
          />
        </p>
        {children}
      </Turn>
    </div>
  );
}

/** The bar that moves while the examiner reads an answer. */
export function Reading({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="mt-4">
      <div className="h-1 overflow-hidden rounded-full bg-wash">
        <div className="h-full w-2/5 animate-sweep rounded-full bg-ink" />
      </div>
      <p className="mt-2.5 text-[0.95rem] text-soft">{children}</p>
    </div>
  );
}
