import { useAction, useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import { EXAMPLE_NOTES } from "../../convex/lib/exampleNotes";
import {
  MAX_IDEAS,
  MAX_NOTES_CHARS,
  MAX_ROUNDS,
  MAX_SPEAKING_SECONDS,
  MAX_TOPIC_CHARS,
  MIN_IDEAS,
  MIN_NOTES_CHARS,
  MIN_TOPIC_CHARS,
} from "../../convex/lib/limits";
import { Play, Spinner } from "../components/Icons";
import { Link } from "../components/Link";
import { Exchange } from "../components/Script";
import { Sheet } from "../components/Sheet";
import { Shell, Turn } from "../components/Shell";
import { messageFrom } from "../lib/errors";
import { EXAMPLE } from "../lib/example";
import { looks } from "../lib/looks";
import { marksFor } from "../lib/marks";
import { rememberedSessionIds } from "../lib/owner";
import { atFrame, buildFrames, type Frame } from "../lib/playback";
import { navigate } from "../lib/router";
import { useStartExam } from "../lib/start";
import { usePlayback } from "../lib/usePlayback";

export function Home() {
  useEffect(() => {
    document.title = "Aloud: an oral exam for whatever you are studying";
  }, []);

  return (
    <Shell>
      <section className="pt-10 pb-10 sm:pt-16 sm:pb-12">
        <h1 className="max-w-[17ch] text-[2.6rem] leading-[1.03] font-extrabold tracking-tight sm:text-[4rem]">
          An oral exam for whatever you are studying.
        </h1>
        <p className="mt-5 max-w-[41rem] text-lg text-soft sm:text-xl">
          Paste your notes or pick a sample. Aloud asks a question, you answer out loud, and it
          marks which ideas you explained, with your own words quoted as the proof.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <a href="#make" className={`${looks.primary} px-5 py-3`}>
            Make an exam from my notes
          </a>
          <a href="#samples" className={`${looks.secondary} px-5 py-3`}>
            Try a sample exam
          </a>
        </div>
      </section>

      <Example />

      <div className="mt-16 grid gap-x-14 gap-y-14 sm:mt-20 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Maker />
        <Samples />
      </div>

      <History />
      <Marking />
    </Shell>
  );
}

// ---------------------------------------------------------------------------
// The worked example: one real exam, shown marked, that can be played back.
// ---------------------------------------------------------------------------

const NARRATION: Record<Frame["phase"], string> = {
  asking: "The examiner asks its first question.",
  speaking: "The learner answers. An idea turns yellow as soon as it comes up.",
  marking: "The examiner reads the whole answer.",
  marked: "Each verdict lands on the words that earned it. Pink is a mistake.",
};

/** The ideas whose signal words had been heard after this many words. */
function heardAfter(words: number): string[] {
  let heard: string[] = [];
  for (const moment of EXAMPLE.hearing) {
    if (moment.words <= words) heard = moment.ids;
  }
  return heard;
}

function Example() {
  const [active, setActive] = useState<string | null>(null);
  const marks = useMemo(
    () => [marksFor({ concepts: EXAMPLE.ideas, flags: EXAMPLE.flags }, 0, EXAMPLE.answer)],
    [],
  );
  const frames = useMemo(
    () => buildFrames([{ text: EXAMPLE.answer, marks: marks[0].length }]),
    [marks],
  );
  const { frame, playing, play, stop } = usePlayback(frames);
  const view = atFrame(EXAMPLE.ideas, EXAMPLE.flags, marks, frame);

  // While it plays, the panel keeps the height it had when finished, so the
  // rest of the page does not move as rows come and go.
  const panel = useRef<HTMLElement>(null);
  const [height, setHeight] = useState<number>();
  function playFromStart() {
    setHeight(panel.current?.offsetHeight);
    play();
  }

  return (
    <section
      ref={panel}
      aria-labelledby="example"
      style={{ minHeight: playing ? height : undefined }}
      className="rounded-lg border border-line p-5 sm:p-8"
    >
      <h2 id="example" className="font-bold">
        Example: one answer, marked
      </h2>
      <p className="mt-1 max-w-3xl text-[0.95rem] text-soft">
        A real run on the sample exam &ldquo;{EXAMPLE.title}&rdquo;, recorded on{" "}
        {EXAMPLE.recordedOn}. The answer was written for this example. The marks are the
        examiner&rsquo;s own, and nothing was edited afterwards.
      </p>

      <div className="mt-7 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <Exchange
            question={EXAMPLE.question}
            speaker="Learner"
            text={EXAMPLE.answer}
            marks={view.marks[0]}
            active={active}
            onActive={setActive}
            limit={frame ? frame.chars : undefined}
            stagger={frame ? 0 : 220}
          />

          <div className={`mt-5 ${playing ? "invisible" : ""}`} aria-hidden={playing}>
            <Turn who="Examiner" sub="follow-up">
              <p className={looks.question}>{EXAMPLE.nextQuestion}</p>
              <p className="mt-1.5 text-[0.95rem] text-soft">
                It asks about the one idea that is still open.
              </p>
            </Turn>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 sm:pl-[7rem]">
            <button
              type="button"
              onClick={playing ? stop : playFromStart}
              className={looks.secondary}
            >
              {playing ? (
                <span aria-hidden="true" className="size-3 rounded-[2px] bg-ink" />
              ) : (
                <Play />
              )}
              {playing ? "Stop the playback" : "Play it back"}
            </button>
            <p role="status" className="flex items-center gap-2 text-[0.95rem] text-soft">
              {frame?.phase === "marking" && <Spinner />}
              {frame ? NARRATION[frame.phase] : ""}
            </p>
          </div>
        </div>

        <Sheet
          ideas={view.ideas}
          flags={view.flags}
          warm={frame?.phase === "speaking" ? heardAfter(frame.words) : []}
          judging={frame?.phase === "marking"}
          compact
          active={active}
          onActive={setActive}
        />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Making an exam from the learner's own material.
// ---------------------------------------------------------------------------

function Maker() {
  const build = useAction(api.exams.build);
  const health = useQuery(api.health.check);
  const [from, setFrom] = useState<"notes" | "topic">("notes");
  const [notes, setNotes] = useState("");
  const [topic, setTopic] = useState("");
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const length = notes.trim().length;
  const ready =
    from === "notes"
      ? length >= MIN_NOTES_CHARS && length <= MAX_NOTES_CHARS
      : topic.trim().length >= MIN_TOPIC_CHARS;

  async function write(event: FormEvent) {
    event.preventDefault();
    if (!ready || writing) return;
    setWriting(true);
    setError(null);
    try {
      const { examId } = await build(from === "notes" ? { notes } : { topic });
      navigate(`/e/${examId}`);
    } catch (problem) {
      setError(messageFrom(problem, "The exam could not be written. Please try again."));
      setWriting(false);
    }
  }

  return (
    <section id="make" aria-labelledby="make-title" className="scroll-mt-6">
      <h2 id="make-title" className={looks.h2}>
        Make an exam from your notes
      </h2>
      <p className="mt-2 max-w-xl text-soft">
        The examiner reads what you paste and writes a marking sheet of {MIN_IDEAS} to {MAX_IDEAS}{" "}
        ideas. Each idea has to point at a passage of your notes, so it cannot test you on something
        your notes do not say.
      </p>

      {health?.examiner === false && (
        <p role="alert" className={`mt-4 ${looks.notice}`}>
          The AI examiner is not connected yet, so exams cannot be written or marked right now.
        </p>
      )}

      <form onSubmit={(event) => void write(event)} className="mt-5">
        {from === "notes" ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="notes" className="font-semibold">
                Your notes
              </label>
              <button
                type="button"
                onClick={() => {
                  setNotes(EXAMPLE_NOTES);
                  setError(null);
                }}
                disabled={writing}
                className={`text-[0.95rem] ${looks.link}`}
              >
                Use example notes
              </button>
            </div>
            <textarea
              id="notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={9}
              disabled={writing}
              placeholder="Paste a few paragraphs from your notes, a textbook page or an article."
              className={`mt-2 resize-y leading-normal ${looks.field}`}
            />
            <p
              className={`mt-2 text-[0.95rem] ${length > MAX_NOTES_CHARS ? "text-wrong" : "text-soft"}`}
            >
              {length > MAX_NOTES_CHARS
                ? `That is ${(length - MAX_NOTES_CHARS).toLocaleString()} characters too long. One exam takes up to ${MAX_NOTES_CHARS.toLocaleString()}, about three pages.`
                : `${length.toLocaleString()} of ${MAX_NOTES_CHARS.toLocaleString()} characters. At least ${MIN_NOTES_CHARS} are needed.`}
            </p>
          </>
        ) : (
          <>
            <label htmlFor="topic" className="font-semibold">
              The topic
            </label>
            <input
              id="topic"
              type="text"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={MAX_TOPIC_CHARS}
              disabled={writing}
              placeholder="For example: how HTTPS keeps a connection private"
              className={`mt-2 ${looks.field}`}
            />
            <p className="mt-2 text-[0.95rem] text-soft">
              With no notes, the examiner writes the marking sheet from what it already knows, and
              nothing checks it against a source.
            </p>
          </>
        )}

        {error && (
          <p role="alert" className={`mt-4 ${looks.notice}`}>
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="submit" disabled={!ready || writing} className={looks.primary}>
            {writing && <Spinner />}
            {writing ? "Writing your exam" : "Write my exam"}
          </button>
          <button
            type="button"
            disabled={writing}
            onClick={() => {
              setFrom(from === "notes" ? "topic" : "notes");
              setError(null);
            }}
            className={`text-[0.95rem] ${looks.link}`}
          >
            {from === "notes" ? "No notes? Name a topic instead" : "Paste notes instead"}
          </button>
        </div>
        <p className="mt-4 max-w-xl text-[0.95rem] text-soft" aria-live="polite">
          {writing
            ? "The examiner is reading. This takes a few seconds."
            : from === "notes"
              ? "Your notes are sent to Groq, the AI service that writes the exam. Aloud keeps the exam and one short passage per idea, and nothing else from your notes."
              : "The topic name is sent to Groq, the AI service that writes the exam."}
        </p>
      </form>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The sample exams, and the exams this browser has already started.
// ---------------------------------------------------------------------------

function Samples() {
  const topics = useQuery(api.sessions.topics);
  const { start, starting, error } = useStartExam();

  return (
    <section id="samples" aria-labelledby="samples-title" className="scroll-mt-6">
      <h2 id="samples-title" className={looks.h2}>
        Or sit a sample exam
      </h2>
      <p className="mt-2 text-soft">
        Three topics whose marking sheets ship with Aloud. Each exam is at most {MAX_ROUNDS} answers
        of {MAX_SPEAKING_SECONDS / 60} minutes.
      </p>
      {error && (
        <p role="alert" className={`mt-4 ${looks.notice}`}>
          {error}
        </p>
      )}
      {topics === undefined ? (
        <p className="mt-5 flex items-center gap-3 text-soft">
          <Spinner /> Loading the samples
        </p>
      ) : (
        <ul className="mt-5 border-b border-line">
          {topics.map((topic) => (
            <li key={topic.slug} className="flex items-center gap-4 border-t border-line py-4">
              <div className="min-w-0 flex-1">
                <p className="text-lg leading-snug font-bold">{topic.title}</p>
                <p className="mt-0.5 text-[0.95rem] text-soft">
                  {topic.blurb} {topic.ideas} ideas.
                </p>
              </div>
              <button
                type="button"
                disabled={starting !== null}
                onClick={() => void start(topic.slug)}
                aria-label={`Start the exam: ${topic.title}`}
                className={`shrink-0 ${looks.secondary}`}
              >
                {starting === topic.slug && <Spinner />}
                Start exam
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function History() {
  const [ids] = useState(rememberedSessionIds);
  const mine = useQuery(api.sessions.summaries, ids.length > 0 ? { ids } : "skip");
  if (!mine || mine.length === 0) return null;
  const newestFirst = [...mine].sort((a, b) => b.startedAt - a.startedAt);

  return (
    <section aria-labelledby="yours" className="mt-16 sm:mt-20">
      <h2 id="yours" className={looks.h2}>
        Your exams
      </h2>
      <p className="mt-2 max-w-xl text-soft">
        Exams started in this browser. Aloud has no accounts, so this list is kept on this device.
      </p>
      <ul className="mt-5 max-w-3xl border-b border-line">
        {newestFirst.map((exam) => (
          <li key={exam.id} className="border-t border-line">
            <Link
              href={`/s/${exam.id}`}
              className="flex flex-wrap items-baseline justify-between gap-x-4 py-3 hover:bg-wash"
            >
              <span className="font-semibold">{exam.title}</span>
              <span className="text-[0.95rem] text-soft">
                {exam.status === "done"
                  ? `${exam.proven} of ${exam.total} explained`
                  : "Not finished"}
                {", "}
                {new Date(exam.startedAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------
// How the marking works, in plain words.
// ---------------------------------------------------------------------------

const MARKING = [
  {
    term: "Explaining, not mentioning",
    body: "Naming an idea is not enough. The examiner marks an idea as explained only when you say how or why it works, and it must quote the words that did it. An idea you only named stays yellow.",
  },
  {
    term: "Every quote is checked by code",
    body: "The AI examiner can be wrong, so its word is not taken. Each quote is searched for, word for word, in what you actually said. If it is not there, the verdict is thrown out, and the receipt says how many were.",
  },
  {
    term: "Mistakes are caught too",
    body: "Each marking sheet lists common wrong beliefs about the topic. If you state one, it is marked in pink with your words beside it.",
  },
  {
    term: "Follow-up questions",
    body: `After each answer the examiner asks about what is still missing. The exam ends when every idea is explained, or after ${MAX_ROUNDS} answers.`,
  },
  {
    term: "What is kept",
    body: "Your voice goes straight from your browser to AssemblyAI, which turns it into text. Aloud stores the text, the marks and the receipt. It never stores the sound.",
  },
];

function Marking() {
  return (
    <section aria-labelledby="marking" className="mt-16 sm:mt-20">
      <h2 id="marking" className={looks.h2}>
        How the marking works
      </h2>
      <p className="mt-2 max-w-2xl text-soft">
        Reading a page twice feels like knowing it. Explaining it without the page is the test, and
        this is how Aloud scores that test.
      </p>
      <dl className="mt-6 max-w-4xl border-b border-line">
        {MARKING.map((item) => (
          <div
            key={item.term}
            className="grid gap-x-10 gap-y-1 border-t border-line py-4 sm:grid-cols-[15rem_minmax(0,1fr)]"
          >
            <dt className="font-bold">{item.term}</dt>
            <dd className="text-soft">{item.body}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
