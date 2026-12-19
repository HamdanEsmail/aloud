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
import { FromPage } from "./FromPage";
import { Play, Spinner } from "./Icons";
import { Score } from "./Paper";
import { Page, Reading } from "./Script";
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
  "ended-early": "It was stopped early.",
};

const ORIGINS: Record<Session["origin"], string> = {
  sample: "This is one of the sample exams. Its list of ideas ships with Aloud.",
  notes:
    "The AI examiner wrote this exam from pasted notes. Every idea on the list had to point at a line in those notes, and code checked the line was really there.",
  topic:
    "The AI examiner drafted this exam from a topic name alone, so nothing checked its list of ideas against a source.",
  link: "The AI examiner wrote this exam from a web page. Every idea on the list had to point at a line on that page, and code checked the line was really there.",
};

/** What the examiner scrawls next to the score. A little cheek for full marks, never for a miss. */
function verdict(proven: number, total: number, answers: number, mine: boolean): string {
  if (answers === 0) return "nothing was answered on this one.";
  if (total > 0 && proven === total) return mine ? "OK fine, you know this." : "full marks.";
  if (proven / Math.max(total, 1) >= 0.6) {
    return mine ? "so close. the list shows what's left." : "so close.";
  }
  if (proven > 0) return mine ? "good start. the list shows what to look at again." : "a good start.";
  return mine ? "not there yet. the list shows what to look at." : "not there yet.";
}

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

  const total = session.concepts.length;
  const proven = session.concepts.filter((idea) => idea.status === "proven").length;
  const voiced = session.answers.filter((answer) => answer.via === "voice").length;
  const typed = session.answers.length - voiced;
  const how = [voiced > 0 && `${voiced} out loud`, typed > 0 && `${typed} typed`]
    .filter(Boolean)
    .join(", ");
  const ended = new Date(session.endedAt ?? session.startedAt);
  const date = ended.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const stampDate = ended.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const examKey = session.examKey;
  const whose = isOwner ? "your answer" : "their answer";

  return (
    <article>
      <header className="pt-7 pb-9 sm:pt-10">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
          <div className="min-w-0 flex-1 basis-[22rem]">
            <p className="hand text-[1.6rem] text-pen">the receipt</p>
            <h1 className={`mt-1.5 ${looks.h1}`}>{session.title}</h1>
            <p className="hand mt-4 text-[1.9rem] text-pen">
              {verdict(proven, total, session.answers.length, isOwner)}
            </p>
          </div>
          <div className="flex items-center gap-5">
            <p>
              <Score
                proven={proven}
                total={total}
                className="w-[6.5rem] -rotate-6 text-[2.9rem] sm:w-[9.5rem] sm:text-[4.2rem]"
                delay={300}
              />
              <span className="sr-only"> ideas explained</span>
            </p>
            <p className="stamp">
              Marked {stampDate}
              <br />
              quotes checked by code
            </p>
          </div>
        </div>

        <p className="mt-6 max-w-2xl text-soft">
          Taken on {date} in {session.answers.length}{" "}
          {session.answers.length === 1 ? "answer" : "answers"}
          {how && ` (${how})`}. {session.finishReason && ENDINGS[session.finishReason]}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          {examKey && (
            <button
              type="button"
              onClick={() => void start(examKey)}
              disabled={starting !== null}
              className={looks.primary}
            >
              {starting !== null && <Spinner />}
              {isOwner ? "Go again" : "Try this one yourself"}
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
              {playing ? "Stop" : "Play it back"}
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

      <div className="grid gap-x-10 gap-y-10 desk:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-label="What was said" className="min-w-0 space-y-10">
          {session.answers.length === 0 && (
            <p className="text-soft">This one was stopped before any answer was given.</p>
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
                <Page
                  number={answer.round + 1}
                  question={answer.question}
                  by={`${whose} (${howGiven(answer)})`}
                  text={answer.text}
                  marks={view.marks[index]}
                  all={marks[index]}
                  active={active}
                  onActive={setActive}
                  limit={now ? frame.chars : undefined}
                  caret={now && frame.phase === "speaking"}
                  stagger={frame === null ? 160 : 0}
                  tape={index === 0}
                  holes
                >
                  {now && frame.phase === "marking" && <Reading>reading the whole answer</Reading>}
                </Page>
              </div>
            );
          })}

          <section aria-labelledby="checked" className="border-t-2 border-dashed border-line pt-6">
            <h2 id="checked" className={looks.h3}>
              How this got checked
            </h2>
            <div className="mt-2 max-w-2xl space-y-2 text-base text-soft">
              <p>
                An AI examiner read each answer and had to back every mark with a quote. Then plain
                code looked for each quote, word for word, in what was actually said.{" "}
                {session.rejectedQuotes > 0
                  ? `${session.rejectedQuotes} ${
                      session.rejectedQuotes === 1 ? "mark was" : "marks were"
                    } thrown out because the quote wasn't there.`
                  : "Nothing had to be thrown out."}
              </p>
              <p>{ORIGINS[session.origin]}</p>
              {session.origin === "link" && session.sourceUrl && (
                <FromPage
                  url={session.sourceUrl}
                  title={session.sourceTitle}
                  cut={session.sourceCut}
                />
              )}
              {session.judgedBy && <p>Examiner model: {session.judgedBy}</p>}
            </div>
          </section>
        </section>

        <aside>
          <div className="desk:sticky desk:top-6">
            <Sheet
              ideas={view.ideas}
              flags={view.flags}
              judging={frame?.phase === "marking"}
              done={!playing}
              numbered={session.answers.length > 1}
              active={active}
              onActive={setActive}
            />
          </div>
        </aside>
      </div>
    </article>
  );
}
