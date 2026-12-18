import { mistakeLetter, mistakeRef } from "../lib/marks";
import { asSentence } from "../lib/text";
import type { Idea, Session } from "../lib/types";
import { Cross, Tick } from "./Icons";

/**
 * The marking sheet: the ideas the examiner listens for, and where each stands.
 *
 * Two things feed it. The stored status of an idea changes only when the
 * examiner has marked an answer. The "hearing this" hint is live: it comes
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

function caption(idea: Idea, shown: Shown, done: boolean): string {
  switch (shown) {
    case "proven":
      return idea.round === null ? "Explained" : `Explained in answer ${idea.round + 1}`;
    case "wrong":
      return "Said incorrectly";
    case "mentioned":
      return "Mentioned, not explained";
    case "hearing":
      return "Hearing this";
    case "checking":
      return "Being checked";
    case "idle":
      return done ? "Not covered" : "Not heard yet";
  }
}

/** The pen stroke on an idea's name. Yellow means it came up; green means it counted. */
const PEN: Record<Shown, string> = {
  idle: "",
  checking: "",
  hearing: "mark mark-hearing animate-draw",
  mentioned: "mark mark-hearing animate-draw",
  proven: "mark mark-proven animate-draw",
  wrong: "mark mark-wrong animate-draw",
};

export function Sheet({
  ideas,
  flags = [],
  warm = [],
  judging = false,
  done = false,
  compact = false,
  active = null,
  onActive,
}: {
  ideas: Idea[];
  flags?: Flag[];
  /** Ideas whose signal words have been heard in the answer being spoken. */
  warm?: string[];
  judging?: boolean;
  /** The exam is over, so the answer key may be shown. */
  done?: boolean;
  /** Leave out the quotes, for when the marked script sits right beside the sheet. */
  compact?: boolean;
  active?: string | null;
  /** Pointing at a row outlines its passage in the script. */
  onActive?: (refId: string | null) => void;
}) {
  const proven = ideas.filter((idea) => idea.status === "proven").length;
  const point = (refId: string) => ({
    onMouseEnter: () => onActive?.(refId),
    onMouseLeave: () => onActive?.(null),
  });

  return (
    <section aria-label="Marking sheet">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold">Marking sheet</h2>
        <p className="text-sm text-soft" aria-live="polite">
          <span className="text-base font-bold text-ink tabular-nums">
            {proven} of {ideas.length}
          </span>{" "}
          explained
        </p>
      </div>

      <ol className="mt-3 border-b border-line">
        {ideas.map((idea, index) => {
          const shown = shownAs(idea, warm, judging);
          return (
            <li
              key={idea.id}
              {...point(idea.id)}
              className={`grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 border-t border-line py-3 transition-colors ${
                active === idea.id ? "bg-wash" : ""
              }`}
            >
              <Box shown={shown} />
              <div className="min-w-0">
                <p className="leading-snug font-semibold">
                  <span className="mr-1.5 font-normal text-soft tabular-nums">{index + 1}</span>
                  {/* The key restarts the pen stroke whenever the idea changes state. */}
                  <span key={shown} className={PEN[shown]}>
                    {idea.label}
                  </span>
                </p>
                <p className="mt-0.5 text-sm text-soft">{caption(idea, shown, done)}</p>
                {!compact && idea.quote && (shown === "proven" || shown === "wrong") && (
                  <p className="mt-1.5 line-clamp-3 text-[0.95rem] leading-snug">
                    &ldquo;{idea.quote}&rdquo;
                  </p>
                )}
                {!compact && idea.note && shown !== "checking" && shown !== "hearing" && (
                  <p className="mt-1 text-sm leading-snug text-soft">{asSentence(idea.note)}</p>
                )}
                {done && shown !== "proven" && idea.detail && (
                  <p className="mt-2 text-sm leading-snug">
                    <span className="font-semibold">A full explanation covers:</span> {idea.detail}
                  </p>
                )}
                {done && shown !== "proven" && idea.source && (
                  <p className="mt-1.5 text-sm leading-snug text-soft">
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
          <h3 className="mt-6 font-bold">Mistakes caught</h3>
          <ol className="mt-3 border-b border-line">
            {flags.map((flag, index) => (
              <li
                key={flag.id}
                {...point(mistakeRef(flag.id))}
                className={`grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 border-t border-line py-3 transition-colors ${
                  active === mistakeRef(flag.id) ? "bg-wash" : ""
                }`}
              >
                <Box shown="wrong" />
                <div className="min-w-0">
                  <p className="leading-snug font-semibold">
                    <span className="mr-1.5 font-normal text-soft">{mistakeLetter(index)}</span>
                    <span className="mark mark-wrong animate-draw">{flag.label}</span>
                  </p>
                  {!compact && (
                    <p className="mt-1.5 line-clamp-3 text-[0.95rem] leading-snug">
                      &ldquo;{flag.quote}&rdquo;
                    </p>
                  )}
                  {flag.note && (
                    <p className="mt-1 text-sm leading-snug text-soft">{asSentence(flag.note)}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

/** The tick box at the start of a row. Its shape says the same thing as the colour. */
function Box({ shown }: { shown: Shown }) {
  const base = "mt-0.5 flex size-5 items-center justify-center rounded-[5px] border-[1.5px]";
  if (shown === "proven") {
    return (
      <span className={`${base} animate-rise border-proven bg-proven text-white`}>
        <Tick />
      </span>
    );
  }
  if (shown === "wrong") {
    return (
      <span className={`${base} border-wrong bg-wrong text-white`}>
        <Cross />
      </span>
    );
  }
  if (shown === "hearing" || shown === "checking") {
    return (
      <span className={`${base} ${shown === "hearing" ? "border-hearing" : "border-faint"}`}>
        <span
          className={`size-2 animate-blink rounded-full ${shown === "hearing" ? "bg-hearing" : "bg-faint"}`}
        />
      </span>
    );
  }
  if (shown === "mentioned") {
    return (
      <span className={`${base} border-hearing`}>
        <span className="h-[1.5px] w-2.5 bg-hearing" />
      </span>
    );
  }
  return <span className={`${base} border-faint`} />;
}
