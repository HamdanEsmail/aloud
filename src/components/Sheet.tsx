import { mistakeLetter, mistakeRef } from "../lib/marks";
import { asSentence } from "../lib/text";
import type { Idea, Session } from "../lib/types";
import { Box, Cross, Tick } from "./Pen";

/**
 * The examiner's list: the ideas it is listening for, and where each stands.
 * It is drawn as an index card lying next to the answer paper.
 *
 * Two things feed it. The stored status of an idea changes only when the
 * examiner has marked an answer. The "heard that" hint is live: it comes
 * from the captions and shows up while the person is still talking.
 */

type Flag = Session["flags"][number];
type Shown = "idle" | "hearing" | "checking" | "mentioned" | "proven" | "wrong";

function shownAs(idea: Idea, warm: string[], judging: boolean): Shown {
  if (idea.status === "proven") return "proven";
  if (judging) return "checking";
  if (warm.includes(idea.id)) return "hearing";
  return idea.status;
}

/** What the examiner jots next to an idea. */
function jotting(idea: Idea, shown: Shown, done: boolean, numbered: boolean): string {
  switch (shown) {
    case "proven":
      return numbered && idea.round !== null ? `got it, in answer ${idea.round + 1}` : "got it";
    case "wrong":
      return "not quite";
    case "mentioned":
      return done ? "named, not explained" : "named it. now say how.";
    case "hearing":
      return "heard that…";
    case "checking":
      return "checking…";
    case "idle":
      return done ? "didn't come up" : "not yet";
  }
}

/** The highlighter on an idea's name. Yellow means it came up; green means it counted. */
const PEN: Record<Shown, string> = {
  idle: "",
  checking: "",
  hearing: "mark mark-hearing animate-draw",
  mentioned: "mark mark-hearing animate-draw",
  proven: "mark mark-proven animate-draw",
  wrong: "mark mark-wrong animate-draw",
};

/** Red pen once the examiner has decided, pencil while it is still open. */
const DECIDED: Record<Shown, boolean> = {
  idle: false,
  checking: false,
  hearing: false,
  mentioned: true,
  proven: true,
  wrong: true,
};

export function Sheet({
  ideas,
  flags = [],
  warm = [],
  judging = false,
  done = false,
  compact = false,
  numbered = false,
  active = null,
  onActive,
  className = "",
}: {
  ideas: Idea[];
  flags?: Flag[];
  /** Ideas whose signal words have been heard in the answer being spoken. */
  warm?: string[];
  judging?: boolean;
  /** The exam is over, so the answer key may be shown. */
  done?: boolean;
  /** Leave out the examiner's notes, for when the card has to stay small. */
  compact?: boolean;
  /** Say which answer an idea was explained in. Only worth it after the first. */
  numbered?: boolean;
  active?: string | null;
  /** Pointing at a row outlines its passage on the paper. */
  onActive?: (refId: string | null) => void;
  className?: string;
}) {
  const proven = ideas.filter((idea) => idea.status === "proven").length;
  const point = (refId: string) => ({
    onMouseEnter: () => onActive?.(refId),
    onMouseLeave: () => onActive?.(null),
  });
  const row = (refId: string) =>
    `grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2.5 border-b border-rule px-5 py-2.5 transition-colors ${
      active === refId ? "bg-desk/60" : ""
    }`;

  return (
    <section aria-label="What the examiner is listening for" className={`card pb-5 ${className}`}>
      <div className="flex items-end justify-between gap-3 border-b-2 border-margin px-5 pt-3.5 pb-1">
        <h2 className="hand text-[1.75rem] text-pen">listening for…</h2>
        <p className="hand text-[1.6rem] text-pen" aria-live="polite">
          <span aria-hidden="true">
            {proven}/{ideas.length}
          </span>
          <span className="sr-only">
            {proven} of {ideas.length} explained
          </span>
        </p>
      </div>

      <ol>
        {ideas.map((idea, index) => {
          const shown = shownAs(idea, warm, judging);
          return (
            <li key={idea.id} {...point(idea.id)} className={row(idea.id)}>
              <Check shown={shown} />
              <div className="min-w-0">
                <p className="leading-snug font-semibold">
                  <span className="hand mr-1.5 text-[1.3rem] text-pen">{index + 1}</span>
                  {/* The key restarts the pen stroke whenever the idea changes state. */}
                  <span key={shown} className={PEN[shown]}>
                    {idea.label}
                  </span>
                </p>
                <p className={`hand text-[1.3rem] ${DECIDED[shown] ? "text-pen" : "text-pencil"}`}>
                  {jotting(idea, shown, done, numbered)}
                </p>
                {!compact && idea.note && (shown === "proven" || shown === "mentioned") && (
                  <p className="mt-0.5 text-base leading-snug text-soft">{asSentence(idea.note)}</p>
                )}
                {done && shown !== "proven" && idea.detail && (
                  <p className="mt-1.5 text-base leading-snug">
                    <span className="font-semibold">A full answer covers:</span> {idea.detail}
                  </p>
                )}
                {done && shown !== "proven" && idea.source && (
                  <p className="mt-1.5 text-base leading-snug text-soft">
                    <span className="font-semibold text-ink">In the notes:</span> &ldquo;
                    {idea.source}&rdquo;
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {flags.length > 0 && (
        <>
          <h3 className="hand border-b border-rule px-5 pt-4 pb-1 text-[1.5rem] text-pen">
            not quite right
          </h3>
          <ol>
            {flags.map((flag, index) => (
              <li
                key={flag.id}
                {...point(mistakeRef(flag.id))}
                className={row(mistakeRef(flag.id))}
              >
                <Check shown="wrong" />
                <p className="min-w-0 leading-snug font-semibold">
                  <span className="hand mr-1.5 text-[1.3rem] text-pen">{mistakeLetter(index)}</span>
                  <span className="mark mark-wrong animate-draw">{flag.label}</span>
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

/** The tick box at the start of a row. What is drawn in it says the same thing as the colour. */
function Check({ shown }: { shown: Shown }) {
  return (
    <span className="relative mt-0.5 block size-5 text-pencil">
      <Box className="size-5" />
      {shown === "proven" && <Tick className="absolute -top-1.5 left-0.5 size-6 text-pen" />}
      {shown === "wrong" && <Cross className="absolute top-0.5 left-0.5 size-4 text-pen" />}
      {shown === "mentioned" && (
        <span className="hand absolute inset-0 grid place-items-center text-[1.3rem] leading-none text-pen">
          ~
        </span>
      )}
      {(shown === "hearing" || shown === "checking") && (
        <span
          className={`absolute inset-0 m-auto size-2 animate-blink rounded-full ${
            shown === "hearing" ? "bg-hearing" : "bg-pencil"
          }`}
        />
      )}
    </span>
  );
}
