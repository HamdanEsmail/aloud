import { asSentence } from "../lib/text";
import type { Idea } from "../lib/types";

/**
 * The concept map: the ideas the examiner listens for, and where each stands.
 *
 * Two things feed it. The stored status of each idea changes only when the
 * examiner has checked an answer. The "hearing this" hint is live: it comes
 * from the captions and shows up while the person is still talking.
 */

type Shown = "idle" | "hearing" | "checking" | "mentioned" | "proven" | "wrong";

const LOOK: Record<Shown, { box: string; dot: string; caption: string }> = {
  idle: {
    box: "border-line bg-card",
    dot: "border-2 border-faint",
    caption: "Not heard yet",
  },
  hearing: {
    box: "border-hearing/50 bg-hearing-soft",
    dot: "bg-hearing animate-breathe",
    caption: "Hearing this…",
  },
  checking: {
    box: "border-line bg-card",
    dot: "bg-faint animate-breathe",
    caption: "Checking…",
  },
  mentioned: {
    box: "border-hearing/50 bg-card",
    dot: "border-2 border-hearing bg-hearing-soft",
    caption: "Mentioned, not explained yet",
  },
  proven: {
    box: "border-proven/50 bg-proven-soft animate-pop",
    dot: "bg-proven text-white",
    caption: "Explained",
  },
  wrong: {
    box: "border-wrong/50 bg-wrong-soft",
    dot: "bg-wrong text-white",
    caption: "Not quite right",
  },
};

function shownAs(idea: Idea, warm: string[], judging: boolean): Shown {
  if (idea.status === "proven") return "proven";
  if (judging) return "checking";
  if (warm.includes(idea.id)) return "hearing";
  return idea.status;
}

export function Ideas({
  concepts,
  warm,
  judging,
}: {
  concepts: Idea[];
  warm: string[];
  judging: boolean;
}) {
  const proven = concepts.filter((idea) => idea.status === "proven").length;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-mono text-xs uppercase tracking-widest text-soft">
          Ideas the examiner listens for
        </h2>
        <p className="font-mono text-sm tabular-nums" aria-live="polite">
          {proven} of {concepts.length} explained
        </p>
      </div>
      <ul className="mt-3 space-y-2.5">
        {concepts.map((idea) => {
          const shown = shownAs(idea, warm, judging);
          const look = LOOK[shown];
          return (
            <li
              key={idea.id}
              className={`rounded-xl border px-4 py-3 transition-colors duration-500 ${look.box}`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-1 flex size-5 shrink-0 items-center justify-center rounded-full ${look.dot}`}
                  aria-hidden="true"
                >
                  {shown === "proven" && <Check />}
                  {shown === "wrong" && <Cross />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-snug">{idea.label}</p>
                  <p className="text-sm text-soft">{look.caption}</p>
                  {idea.quote && (shown === "proven" || shown === "wrong") && (
                    <blockquote
                      className={`mt-2 border-l-2 pl-3 font-serif text-[1.05rem] leading-snug italic ${
                        shown === "proven" ? "border-proven" : "border-wrong"
                      }`}
                    >
                      &ldquo;{idea.quote}&rdquo;
                    </blockquote>
                  )}
                  {idea.note && shown !== "checking" && shown !== "hearing" && (
                    <p className="mt-1.5 text-sm leading-snug text-soft">{asSentence(idea.note)}</p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2.5 6.5 5 9l4.5-5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Cross() {
  return (
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m3 3 6 6M9 3 3 9" strokeLinecap="round" />
    </svg>
  );
}
