import { useAction, useQuery } from "convex/react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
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
import { checkLink, isLink } from "../../convex/lib/link";
import { Play, Spinner } from "../components/Icons";
import { Link } from "../components/Link";
import { Paper, Score } from "../components/Paper";
import { Arrow, ArrowLeft } from "../components/Pen";
import { Page, Reading } from "../components/Script";
import { Sheet } from "../components/Sheet";
import { Shell } from "../components/Shell";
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
    document.title = "Aloud: think you know it? Say it out loud.";
    // A link such as /#samples arrives before this page has been drawn, so the
    // browser finds nothing to jump to. Jump now that the section exists.
    const section = window.location.hash.slice(1);
    if (section) document.getElementById(section)?.scrollIntoView();
  }, []);

  return (
    <Shell
      aside={
        <nav aria-label="On this page" className="hidden items-center gap-7 font-semibold sm:flex">
          <a href="#marking" className="underline-offset-[5px] hover:underline">
            How it marks you
          </a>
          <a href="#samples" className="underline-offset-[5px] hover:underline">
            Samples
          </a>
        </nav>
      }
    >
      <section className="pt-6 sm:pt-9">
        <h1 className="display relative text-[clamp(3.25rem,9.2vw,6.5rem)] leading-[0.93] tracking-[-0.035em]">
          <span className="block">
            Think you <span className="block sm:inline">know it?</span>
          </span>
          <span className="block w-fit sm:relative">
            Say it{" "}
            <span className="block sm:inline">
              <span className="swipe">out loud.</span>
            </span>
            {/*
              The examiner's aside, scribbled next to the headline. On a phone
              the headline takes four lines, so the aside sits beside "Say it"
              with its arrow curling down. On anything wider it sits at the end
              of the last line with its arrow pointing straight back.
            */}
            <span className="hand absolute top-1/2 right-0 -rotate-6 text-[clamp(1.4rem,0.3em,2rem)] leading-none tracking-normal text-pen sm:right-auto sm:left-full sm:ml-[1em] sm:flex sm:w-max sm:-translate-y-1/2 sm:-rotate-3 sm:items-center sm:gap-[0.3em]">
              <ArrowLeft className="hidden h-[0.85em] w-[1.9em] sm:block" />
              <span className="block">
                that&rsquo;s the
                <br />
                whole test
              </span>
              <Arrow className="-ml-[0.4em] block h-[1.55em] w-[2.55em] sm:hidden" />
            </span>
          </span>
        </h1>

        <div className="mt-7 grid items-end gap-x-12 gap-y-7 desk:mt-9 desk:grid-cols-[minmax(0,1fr)_auto]">
          <p className="max-w-[35rem] text-lg sm:text-xl">
            Paste your notes and Aloud asks you a question about them. Answer out loud, like
            you&rsquo;re telling a friend. Then it marks you like a teacher with a red pen, and{" "}
            <strong className="font-bold">
              every tick points at the exact words that earned it.
            </strong>
          </p>
          <div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <a href="#make" className={`${looks.primary} px-6 py-4 text-lg`}>
                <span aria-hidden="true" className="size-3 rounded-full bg-pen" />
                Test me on my notes
              </a>
              <a href="#samples" className={`${looks.link} text-lg`}>
                or try a sample
              </a>
            </div>
            <p className="hand mt-3.5 origin-left -rotate-2 text-[1.6rem] text-pen sm:ml-8">
              no sign-up. takes a few minutes.
            </p>
          </div>
        </div>
      </section>

      <Example />

      <div className="mt-20 grid gap-x-14 gap-y-16 sm:mt-24 desk:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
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
  asking: "First, the question.",
  speaking: "Now the answer. Watch the list: an idea goes yellow the moment it comes up.",
  marking: "The examiner reads the whole thing.",
  marked: "Every tick lands on the words that earned it. Pink means not quite.",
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
  const proven = EXAMPLE.ideas.filter((idea) => idea.status === "proven").length;

  // While it plays, the list keeps the height it had when finished, so the
  // rest of the page does not move as its rows come and go.
  const list = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  function playFromStart() {
    setHeight(list.current?.offsetHeight);
    play();
  }

  return (
    <section aria-labelledby="example" className="mt-12 sm:mt-14">
      <h2 id="example" className="sr-only">
        An example: one answer, marked
      </h2>

      {/* The button sits above the paper, so what it starts happens right under it. */}
      <div className="mb-8 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" onClick={playing ? stop : playFromStart} className={looks.secondary}>
          {playing ? <span aria-hidden="true" className="size-3 rounded-[2px] bg-ink" /> : <Play />}
          {playing ? "Stop" : "Watch it get marked"}
        </button>
        <p role="status" className="min-w-0 flex-1 basis-64 text-soft">
          {frame
            ? NARRATION[frame.phase]
            : "Here's one the examiner marked earlier. Press play to watch it happen."}
        </p>
      </div>

      <div className="grid gap-x-10 gap-y-9 desk:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <Page
            className="desk:-rotate-[0.6deg]"
            tape
            holes
            number={1}
            question={EXAMPLE.question}
            by="a learner's answer, typed:"
            text={EXAMPLE.answer}
            marks={view.marks[0]}
            all={marks[0]}
            active={active}
            onActive={setActive}
            limit={frame ? frame.chars : undefined}
            caret={frame?.phase === "speaking"}
            stagger={frame ? 0 : 220}
            corner={
              <span
                aria-hidden={playing}
                className={`float-right ml-3 flex h-[calc(var(--rule)*3)] w-[6rem] flex-col items-center sm:h-[calc(var(--rule)*4)] sm:w-[8.25rem] ${
                  playing ? "invisible" : ""
                }`}
              >
                {/* The key redraws the ring when a playback ends. */}
                <Score
                  key={playing ? "playing" : "still"}
                  proven={proven}
                  total={EXAMPLE.ideas.length}
                  className="w-full -rotate-6 text-[2.6rem] sm:text-[3.6rem]"
                  delay={900}
                />
                <span className="hand -rotate-3 text-[1.35rem] text-pen sm:text-[1.5rem]">
                  so close!
                </span>
              </span>
            }
          >
            <p
              aria-hidden={playing}
              className={`hand mt-[var(--rule)] text-[1.5rem] text-pen ${
                playing ? "invisible" : ""
              }`}
            >
              one idea left, so the next question is: &ldquo;{EXAMPLE.nextQuestion}&rdquo;
            </p>
            {frame?.phase === "marking" && <Reading>reading the whole answer</Reading>}
          </Page>

          <p className="mt-7 max-w-2xl text-base text-soft">
            That&rsquo;s a real one: our sample exam &ldquo;{EXAMPLE.title}&rdquo;, marked on{" "}
            {EXAMPLE.recordedOn}. We wrote the answer for this demo. The marks are the
            examiner&rsquo;s own, and nobody touched them afterwards.
          </p>
        </div>

        <div
          ref={list}
          style={{ minHeight: playing ? height : undefined }}
          className="desk:mt-10 desk:-ml-4 desk:rotate-[1.2deg]"
        >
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
  // A box holding nothing but one web address is a link: the page gets read instead.
  const link = from === "notes" && isLink(notes) ? checkLink(notes) : null;
  const ready = link
    ? link.ok
    : from === "notes"
      ? length >= MIN_NOTES_CHARS && length <= MAX_NOTES_CHARS
      : topic.trim().length >= MIN_TOPIC_CHARS;

  async function write(event: FormEvent) {
    event.preventDefault();
    if (!ready || writing) return;
    setWriting(true);
    setError(null);
    try {
      const { examId } = await build(
        link?.ok ? { url: link.url } : from === "notes" ? { notes } : { topic },
      );
      navigate(`/e/${examId}`);
    } catch (problem) {
      setError(messageFrom(problem, "Couldn't write that exam. Give it another go."));
      setWriting(false);
    }
  }

  return (
    <section id="make" aria-labelledby="make-title" className="scroll-mt-6">
      <h2 id="make-title" className={looks.h2}>
        Bring your own notes
      </h2>
      <p className="mt-3 max-w-xl text-soft">
        Paste a page of notes, or a link to a web page. The examiner picks {MIN_IDEAS} to{" "}
        {MAX_IDEAS} ideas to listen for, and each one has to point at a line in your notes or on
        the page. So it can&rsquo;t test you on something they never said.
      </p>

      {health?.examiner === false && (
        <p role="alert" className={`mt-4 ${looks.notice}`}>
          The AI examiner isn&rsquo;t connected right now, so exams can&rsquo;t be written or
          marked.
        </p>
      )}

      <form onSubmit={(event) => void write(event)} className="mt-6">
        {from === "notes" ? (
          <>
            <div className="mb-7 flex items-baseline justify-between gap-3">
              <label htmlFor="notes" className="font-bold">
                Your notes
              </label>
              <button
                type="button"
                onClick={() => {
                  setNotes(EXAMPLE_NOTES);
                  setError(null);
                }}
                disabled={writing}
                className={looks.link}
              >
                Use our example notes
              </button>
            </div>
            <Paper tape>
              <textarea
                id="notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={writing}
                placeholder="Paste a few paragraphs from your notes, a textbook page or an article. A link to a web page works too."
                className="lined"
                style={{ "--rows": 9 } as CSSProperties}
              />
            </Paper>
            <p
              className={`mt-3 text-base ${
                length > MAX_NOTES_CHARS || (link && !link.ok)
                  ? "font-semibold text-pen"
                  : "text-soft"
              }`}
            >
              {link
                ? link.ok
                  ? `That's a link, so the examiner will read the page at ${link.host} and write your exam from its text.`
                  : link.message
                : length > MAX_NOTES_CHARS
                  ? `That's ${(length - MAX_NOTES_CHARS).toLocaleString()} characters too many. One exam takes up to ${MAX_NOTES_CHARS.toLocaleString()}, about three pages.`
                  : `${length.toLocaleString()} of ${MAX_NOTES_CHARS.toLocaleString()} characters. It needs at least ${MIN_NOTES_CHARS}, or paste a link to a page.`}
            </p>
          </>
        ) : (
          <>
            <label htmlFor="topic" className="font-bold">
              The topic
            </label>
            <input
              id="topic"
              type="text"
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={MAX_TOPIC_CHARS}
              disabled={writing}
              placeholder="Like: how HTTPS keeps a connection private"
              className={`mt-2 ${looks.field}`}
            />
            <p className="mt-3 text-base text-soft">
              With no notes, the examiner writes its list from what it already knows, and nothing
              checks that list against a source.
            </p>
          </>
        )}

        {error && (
          <p role="alert" className={`mt-4 ${looks.notice}`}>
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="submit" disabled={!ready || writing} className={`${looks.primary} text-lg`}>
            {writing && <Spinner />}
            {link
              ? writing
                ? "Reading the page"
                : "Read it and write my exam"
              : writing
                ? "Writing your exam"
                : "Write my exam"}
          </button>
          <button
            type="button"
            disabled={writing}
            onClick={() => {
              setFrom(from === "notes" ? "topic" : "notes");
              setError(null);
            }}
            className={looks.link}
          >
            {from === "notes" ? "No notes? Name a topic instead" : "Paste notes instead"}
          </button>
        </div>
        <p className="mt-4 max-w-xl text-base text-soft" aria-live="polite">
          {writing
            ? link
              ? "Fetching the page, then the examiner reads it. Give it up to half a minute."
              : "The examiner is reading. Give it a few seconds."
            : link
              ? "The link is sent to Firecrawl, which reads the page, and the page's text goes to Groq, the AI service that writes the exam. Aloud keeps the exam, the link and one short passage per idea."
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
        Or grab a sample
      </h2>
      <p className="mt-3 text-soft">
        Three exams we wrote. Each one is up to {MAX_ROUNDS} questions, {MAX_SPEAKING_SECONDS / 60}{" "}
        minutes an answer.
      </p>
      {error && (
        <p role="alert" className={`mt-4 ${looks.notice}`}>
          {error}
        </p>
      )}
      {topics === undefined ? (
        <p className="mt-6 flex items-center gap-3 text-soft">
          <Spinner /> Getting the samples
        </p>
      ) : (
        <ul className="mt-6 space-y-5">
          {topics.map((topic, index) => (
            <li
              key={topic.slug}
              className={`card px-5 pt-4 pb-5 ${
                index % 2 ? "desk:rotate-[0.6deg]" : "desk:-rotate-[0.5deg]"
              }`}
            >
              <h3 className={looks.h3}>{topic.title}</h3>
              <p className="mt-1.5 text-soft">{topic.blurb}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <span className="hand text-[1.45rem] text-pen">{topic.ideas} ideas to explain</span>
                <button
                  type="button"
                  disabled={starting !== null}
                  onClick={() => void start(topic.slug)}
                  aria-label={`Try this one: ${topic.title}`}
                  className={`${looks.secondary} px-4 py-2`}
                >
                  {starting === topic.slug && <Spinner />}
                  Try this one
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Each sticky note leans a little, and no two neighbours lean the same way. */
const LEANS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];
/** How many sticky notes are out before you ask for the rest. */
const NOTES_OUT = 8;

function History() {
  const [ids] = useState(rememberedSessionIds);
  const [all, setAll] = useState(false);
  const mine = useQuery(api.sessions.summaries, ids.length > 0 ? { ids } : "skip");
  if (!mine || mine.length === 0) return null;
  const newestFirst = [...mine].sort((a, b) => b.startedAt - a.startedAt);
  const out = all ? newestFirst : newestFirst.slice(0, NOTES_OUT);

  return (
    <section aria-labelledby="yours" className="mt-20 sm:mt-24">
      <h2 id="yours" className={looks.h2}>
        Your exams
      </h2>
      <p className="mt-3 max-w-xl text-soft">
        The ones you started in this browser. There are no accounts here, so this list lives on
        this device.
      </p>
      <ul className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] sm:gap-5">
        {out.map((exam, index) => (
          <li key={exam.id}>
            <Link
              href={`/s/${exam.id}`}
              className={`sticky-note flex h-full min-h-[9.5rem] flex-col p-4 transition-[rotate,translate] duration-150 hover:-translate-y-1 hover:rotate-0 ${
                LEANS[index % LEANS.length]
              }`}
            >
              <span className="leading-snug font-semibold">{exam.title}</span>
              {exam.status === "done" ? (
                <span className="hand mt-auto pt-3 text-[2.1rem] leading-none text-pen">
                  <span aria-hidden="true">
                    {exam.proven}/{exam.total}
                  </span>
                  <span className="sr-only">
                    {exam.proven} of {exam.total} explained
                  </span>
                </span>
              ) : (
                <span className="hand mt-auto pt-3 text-[1.5rem] leading-none text-pen">
                  not finished
                </span>
              )}
              <span className="mt-1 text-[0.95rem] text-soft">
                {new Date(exam.startedAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {newestFirst.length > NOTES_OUT && (
        <button type="button" onClick={() => setAll(!all)} className={`mt-7 ${looks.link}`}>
          {all ? "Show fewer" : `Show all ${newestFirst.length}`}
        </button>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// How the marking works, in plain words.
// ---------------------------------------------------------------------------

const MARKING = [
  {
    term: "Explaining, not just mentioning",
    body: "Naming an idea isn't enough. You get the tick only when you say how or why it works, and the examiner has to quote the words that did it. An idea you only named stays yellow.",
  },
  {
    term: "Every quote gets checked by code",
    body: "The AI examiner can be wrong, so nobody takes its word for it. Code looks for each quote, word for word, in what you actually said. If it isn't there, the mark is thrown out, and your receipt says how many were.",
  },
  {
    term: "It catches mistakes too",
    body: "Each exam comes with a few common wrong ideas about the topic. Say one and it gets marked in pink, with a note on what was off.",
  },
  {
    term: "Follow-up questions",
    body: `After each answer, the examiner asks about whatever is still missing. It's over when you've explained everything, or after ${MAX_ROUNDS} answers.`,
  },
  {
    term: "What gets kept",
    body: "Your voice goes straight from your browser to AssemblyAI, which turns it into text. Aloud stores the text, the marks and the receipt. It never stores the sound.",
  },
];

function Marking() {
  return (
    <section aria-labelledby="marking" className="mt-20 sm:mt-24">
      <h2 id="marking" className={`scroll-mt-6 ${looks.h2}`}>
        How it marks you
      </h2>
      <p className="mt-3 max-w-2xl text-soft">
        Reading a page twice feels like knowing it. Explaining it with the page shut is the real
        test. Here&rsquo;s how Aloud scores that.
      </p>
      <ol className="mt-8 grid gap-x-12 gap-y-8 desk:grid-cols-2">
        {MARKING.map((item, index) => (
          <li key={item.term} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2">
            <span aria-hidden="true" className="hand text-[2.5rem] leading-[0.85] text-pen">
              {index + 1}
            </span>
            <div>
              <h3 className={looks.h3}>{item.term}</h3>
              <p className="mt-1.5 text-soft">{item.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
