import { useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import { AnswerPanel } from "../components/AnswerPanel";
import { CopyLink } from "../components/CopyLink";
import { Spinner } from "../components/Icons";
import { Link } from "../components/Link";
import { Receipt } from "../components/Receipt";
import { Exchange, Reading } from "../components/Script";
import { Sheet } from "../components/Sheet";
import { Shell, Turn } from "../components/Shell";
import { messageFrom } from "../lib/errors";
import { looks } from "../lib/looks";
import { marksFor } from "../lib/marks";
import { ownerKeyFor } from "../lib/owner";
import { howGiven } from "../lib/text";
import type { Live, Session } from "../lib/types";

/**
 * One address, three views. The person who started the session answers here.
 * Anyone else with the link watches it happen. When the exam is over, the same
 * address shows the receipt.
 *
 * `useQuery` is a live subscription: when the data changes on the server,
 * Convex pushes the new result and this page redraws. There is no refresh
 * button and no polling anywhere in this file.
 */
export function SessionPage({ id }: { id: string }) {
  const session = useQuery(api.sessions.get, { sessionId: id });
  const live = useQuery(api.live.get, { sessionId: id });
  const [ownerKey] = useState(() => ownerKeyFor(id));
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  const title = session?.title;
  useEffect(() => {
    document.title = title ? `${title} · Aloud` : "Aloud";
  }, [title]);

  // When the exam ends the page turns into the receipt. Start it from the top.
  const done = session?.status === "done";
  useEffect(() => {
    if (done) window.scrollTo({ top: 0 });
  }, [done]);

  if (session === undefined) {
    return (
      <Shell>
        <p className="flex items-center gap-3 py-16 text-soft">
          <Spinner /> Opening the exam
        </p>
      </Shell>
    );
  }

  if (session === null) {
    return (
      <Shell>
        <div className="py-16">
          <h1 className={looks.h1}>This exam does not exist</h1>
          <p className="mt-3 text-soft">The link may be mistyped, or the exam was removed.</p>
          <Link href="/" className={`mt-6 ${looks.primary}`}>
            Go to the start
          </Link>
        </div>
      </Shell>
    );
  }

  if (session.status === "done") {
    return (
      <Shell aside={<CopyLink label="Copy receipt link" />}>
        <Receipt session={session} isOwner={ownerKey !== null} />
      </Shell>
    );
  }

  const speaker = ownerKey ? "You" : "Learner";
  // While an answer is being marked it is still the newest thing on the page.
  const current = session.answers.find((answer) => answer.round === session.round);
  const earlier = session.answers.filter((answer) => answer.round < session.round);

  return (
    <Shell aside={<CopyLink label="Copy watch link" />}>
      <header className="pt-8 pb-8 sm:pt-12 sm:pb-10">
        <h1 className={looks.h1}>{session.title}</h1>
        <p className="mt-2.5 max-w-2xl text-soft">
          {ownerKey
            ? `Your exam. It ends when every idea on the sheet is explained, or after ${session.maxRounds} answers.`
            : "You are watching this exam live. The words appear as they are said."}
        </p>
      </header>

      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-label="The exam" className="min-w-0 space-y-6">
          <Turn who="Examiner" sub={`question ${session.round + 1} of up to ${session.maxRounds}`}>
            <p className={looks.question}>{session.question}</p>
          </Turn>

          {session.status === "answering" && ownerKey && (
            <Turn who="You">
              <AnswerPanel
                key={session.round}
                session={session}
                ownerKey={ownerKey}
                typing={typing}
                onTypingChange={setTyping}
              />
              {session.round > 0 && <EndEarly session={session} ownerKey={ownerKey} />}
            </Turn>
          )}

          {session.status === "answering" && !ownerKey && (
            <Turn who="Learner">
              <Watching live={live ?? null} />
            </Turn>
          )}

          {session.status !== "answering" && (
            <Turn who={speaker} sub={current ? howGiven(current) : undefined}>
              {current && <p className={looks.words}>{current.text}</p>}
              {session.status === "judging" && (
                <Reading>
                  The examiner is reading this answer. Each verdict needs a quote, and a quote that
                  is not word for word in the answer is thrown out.
                </Reading>
              )}
              {session.status === "stalled" && <Stalled session={session} ownerKey={ownerKey} />}
            </Turn>
          )}
        </section>

        <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-6">
            <Sheet
              ideas={session.concepts}
              flags={session.flags}
              warm={live?.warm ?? []}
              judging={session.status === "judging"}
              active={active}
              onActive={setActive}
            />
          </div>
        </aside>

        {earlier.length > 0 && (
          <section
            aria-labelledby="earlier"
            className="min-w-0 space-y-6 border-t border-line pt-8 lg:col-start-1"
          >
            <h2 id="earlier" className="font-bold">
              Marked so far
            </h2>
            {earlier.map((answer) => (
              <Exchange
                key={answer.round}
                question={answer.question}
                questionNote={`question ${answer.round + 1}`}
                speaker={speaker}
                speakerNote={howGiven(answer)}
                text={answer.text}
                marks={marksFor(session, answer.round, answer.text)}
                active={active}
                onActive={setActive}
                stagger={160}
              />
            ))}
          </section>
        )}
      </div>
    </Shell>
  );
}

function Stalled({ session, ownerKey }: { session: Session; ownerKey: string | null }) {
  const retry = useMutation(api.sessions.retryJudge);
  const finish = useMutation(api.sessions.finish);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError(messageFrom(problem));
    }
  }

  return (
    <div className="mt-5">
      <p role="alert" className={looks.notice}>
        {session.judgeError ?? "The examiner could not be reached."} The answer is saved.
      </p>
      {ownerKey && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void run(() => retry({ sessionId: session.id, ownerKey }))}
            className={looks.primary}
          >
            Ask the examiner again
          </button>
          <button
            type="button"
            onClick={() => void run(() => finish({ sessionId: session.id, ownerKey }))}
            className={looks.secondary}
          >
            End here and see the receipt
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={`mt-3 ${looks.notice}`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** What someone watching sees while the learner answers: their words, as they come. */
function Watching({ live }: { live: Live | null }) {
  const text = live?.text ?? "";
  return (
    <div>
      <p className="flex items-center gap-2 text-[0.95rem] font-semibold">
        {live?.speaking && (
          <span aria-hidden="true" className="size-2 animate-blink rounded-full bg-ink" />
        )}
        {live?.speaking ? "Speaking now" : text ? "Writing an answer" : "Has not started answering"}
      </p>
      <p className={`mt-3 min-h-32 ${looks.words} ${text ? "" : "text-soft"}`} aria-live="polite">
        {text || "Their words appear here as they answer."}
      </p>
    </div>
  );
}

function EndEarly({ session, ownerKey }: { session: Session; ownerKey: string }) {
  const finish = useMutation(api.sessions.finish);
  return (
    <p className="mt-2 text-[0.95rem] text-soft">
      <button
        type="button"
        onClick={() => void finish({ sessionId: session.id, ownerKey }).catch(() => undefined)}
        className={looks.link}
      >
        End here and see the receipt
      </button>
    </p>
  );
}
