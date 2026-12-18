import { useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { tokenize } from "../../convex/lib/text";
import { looks } from "../lib/looks";
import { marksFor } from "../lib/marks";
import { atFrame, buildFrames, paceFrom } from "../lib/playback";
import { useStartExam } from "../lib/start";
import { howGiven } from "../lib/text";
import type { Session } from "../lib/types";
import { usePlayback } from "../lib/usePlayback";
import { CopyLink } from "./CopyLink";
import { Play, Spinner } from "./Icons";
import { Exchange, Reading } from "./Script";
import { Sheet } from "./Sheet";

/**
 * The receipt: everything that was said, with the examiner's marks on it.
 *
 * Nothing here is the AI's opinion alone. Every marked passage was found word
 * for word in the answer before it was allowed onto this page.
 */

const ENDINGS: Record<NonNullable<Session["finishReason"]>, string> = {
  "all-proven": "It ended when every idea was explained.",
  rounds: "It ended after the last follow-up question.",
  "ended-early": "The learner ended it early.",
};

const ORIGINS: Record<Session["origin"], string> = {
  sample: "This is a sample exam. Its marking sheet ships with Aloud.",
  notes:
    "This exam was written by the AI examiner from pasted notes. Each idea on the sheet had to point at a passage of those notes, and the code checked that the passage was really there.",
  topic:
    "This exam was drafted by the AI examiner from a topic name alone, so its marking sheet was not checked against any source.",
};

export function Receipt({ session, isOwner }: { session: Session; isOwner: boolean }) {
  const [active, setActive] = useState<string | null>(null);
  const { start, starting, error } = useStartExam();

  // When each word was spoken, so a spoken exam plays back at its own pace.
  const spoken = session.answers.some((answer) => answer.via === "voice");
  const timings = useQuery(api.sessions.timings, spoken ? { sessionId: session.id } : "skip");

  const marks = useMemo(
    () => session.answers.map((answer) => marksFor(session, answer.round, answer.text)),
    [session],
  );
  const frames = useMemo(
    () =>
      buildFrames(
        session.answers.map((answer, index) => {
          const words = timings?.find((timing) => timing.round === answer.round)?.words;
          return {
            text: answer.text,
            marks: marks[index].length,
            pace: words ? paceFrom(tokenize(answer.text).length, words) : undefined,
          };
        }),
      ),
    [session.answers, marks, timings],
  );
  const { frame, playing, play, stop } = usePlayback(frames);
  const view = atFrame(session.concepts, session.flags, marks, frame);

  // During playback the page follows the answer that is arriving.
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const playingRound = frame?.round;
  useEffect(() => {
    if (playingRound === undefined) return;
    rows.current[playingRound]?.scrollIntoView({ block: "nearest" });
  }, [playingRound]);

  const proven = session.concepts.filter((idea) => idea.status === "proven").length;
  const voiced = session.answers.filter((answer) => answer.via === "voice").length;
  const typed = session.answers.length - voiced;
  const how = [voiced > 0 && `${voiced} spoken`, typed > 0 && `${typed} typed`]
    .filter(Boolean)
    .join(", ");
  const date = new Date(session.endedAt ?? session.startedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const examKey = session.examKey;

  return (
    <article>
      <header className="pt-8 pb-8 sm:pt-12 sm:pb-10">
        <h1 className={looks.h1}>{session.title}</h1>
        <p className="mt-4 text-5xl leading-none font-extrabold tracking-tight sm:text-6xl">
          {proven} of {session.concepts.length}{" "}
          <span className="text-2xl tracking-normal sm:text-3xl">
            {session.concepts.length === 1 ? "idea" : "ideas"} explained
          </span>
        </p>
        <p className="mt-4 max-w-2xl text-soft">
          Receipt for an oral exam taken on {date}, in {session.answers.length}{" "}
          {session.answers.length === 1 ? "answer" : "answers"}
          {how && ` (${how})`}. {session.finishReason && ENDINGS[session.finishReason]}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
          {examKey && (
            <button
              type="button"
              onClick={() => void start(examKey)}
              disabled={starting !== null}
              className={looks.primary}
            >
              {starting !== null && <Spinner />}
              {isOwner ? "Try this exam again" : "Take this exam yourself"}
            </button>
          )}
          {session.answers.length > 0 && (
            <button
              type="button"
              onClick={playing ? stop : play}
              disabled={spoken && timings === undefined}
              className={looks.secondary}
            >
              {playing ? (
                <span aria-hidden="true" className="size-3 rounded-[2px] bg-ink" />
              ) : (
                <Play />
              )}
              {playing ? "Stop the playback" : "Play it back"}
            </button>
          )}
          {examKey && <CopyLink look="link" label="Copy exam link" path={`/e/${examKey}`} />}
        </div>
        {error && (
          <p role="alert" className={`mt-4 max-w-xl ${looks.notice}`}>
            {error}
          </p>
        )}
      </header>

      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-label="What was said" className="min-w-0 space-y-8">
          {session.answers.length === 0 && (
            <p className="text-soft">The exam was ended before any answer was given.</p>
          )}
          {session.answers.map((answer, index) => {
            // During playback, answers still to come keep their place but stay unseen.
            const toCome = frame !== null && index > frame.round;
            const now = frame !== null && index === frame.round;
            return (
              <div
                key={answer.round}
                ref={(element) => {
                  rows.current[index] = element;
                }}
                className={`scroll-my-6 ${toCome ? "invisible" : ""}`}
                aria-hidden={toCome}
              >
                <Exchange
                  question={answer.question}
                  questionNote={`question ${answer.round + 1}`}
                  speaker={isOwner ? "You" : "Learner"}
                  speakerNote={howGiven(answer)}
                  text={answer.text}
                  marks={view.marks[index]}
                  active={active}
                  onActive={setActive}
                  limit={now ? frame.chars : undefined}
                  stagger={frame === null ? 160 : 0}
                >
                  {now && frame.phase === "marking" && (
                    <Reading>The examiner reads the whole answer before marking it.</Reading>
                  )}
                </Exchange>
              </div>
            );
          })}

          <section aria-labelledby="checked" className="border-t border-line pt-6 sm:pl-[7rem]">
            <h2 id="checked" className="font-bold">
              How this was checked
            </h2>
            <div className="mt-2 max-w-2xl space-y-2 text-[0.95rem] text-soft">
              <p>
                An AI examiner read each answer and had to back every verdict with a quote. The code
                then searched for each quote, word for word, in what was actually said.{" "}
                {session.rejectedQuotes > 0
                  ? `${session.rejectedQuotes} ${
                      session.rejectedQuotes === 1 ? "verdict was" : "verdicts were"
                    } thrown out because the quote was not there.`
                  : "No verdict had to be thrown out."}
              </p>
              <p>{ORIGINS[session.origin]}</p>
              {session.judgedBy && <p>Examiner model: {session.judgedBy}</p>}
            </div>
          </section>
        </section>

        <aside>
          <div className="lg:sticky lg:top-6">
            <Sheet
              ideas={view.ideas}
              flags={view.flags}
              judging={frame?.phase === "marking"}
              done={!playing}
              active={active}
              onActive={setActive}
            />
          </div>
        </aside>
      </div>
    </article>
  );
}
