import { useMutation, useQuery } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../convex/_generated/api";
import { AnswerPanel } from "../components/AnswerPanel";
import { CopyLink } from "../components/CopyLink";
import { Spinner } from "../components/Icons";
import { Link } from "../components/Link";
import { Paper } from "../components/Paper";
import { Receipt } from "../components/Receipt";
import { Page, Reading } from "../components/Script";
import { Sheet } from "../components/Sheet";
import { Shell } from "../components/Shell";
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
          <h1 className={looks.h1}>Can&rsquo;t find that exam</h1>
          <p className="mt-4 text-soft">Check the link? It might be mistyped, or the exam is gone.</p>
          <Link href="/" className={`mt-6 ${looks.primary}`}>
            Back to the start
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

  const whose = ownerKey ? "your answer" : "their answer";
  // While an answer is being marked it is still the newest thing on the page.
  const current = session.answers.find((answer) => answer.round === session.round);
  const earlier = session.answers.filter((answer) => answer.round < session.round);
  const question = (
    <p className="font-bold">
      Q{session.round + 1}. {session.question}
    </p>
  );

  return (
    <Shell aside={<CopyLink label="Copy watch link" />}>
      <header className="pt-7 pb-8 sm:pt-10">
        <h1 className={looks.h1}>{session.title}</h1>
        <p className="mt-4 max-w-2xl text-soft">
          {ownerKey
            ? `It's over when you've explained everything on the list, or after ${session.maxRounds} answers.`
            : "You're watching this one live. The words show up as they're said."}
        </p>
      </header>

      <div className="grid gap-x-10 gap-y-10 desk:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-label="The exam" className="min-w-0">
          <p className="hand mb-5 text-[1.5rem] text-pen">
            question {session.round + 1} of up to {session.maxRounds}
          </p>

          {session.status === "answering" && ownerKey && (
            <>
              <AnswerPanel
                key={session.round}
                session={session}
                ownerKey={ownerKey}
                typing={typing}
                onTypingChange={setTyping}
                question={question}
              />
              {session.round > 0 && <EndEarly session={session} ownerKey={ownerKey} />}
            </>
          )}

          {session.status === "answering" && !ownerKey && (
            <Watching question={question} live={live ?? null} />
          )}

          {session.status !== "answering" && (
            <>
              <Paper tape holes>
                {question}
                <p className="hand text-[1.4rem] text-pencil">
                  {current ? `${whose} (${howGiven(current)})` : whose}
                </p>
                <p>{current?.text}</p>
                {session.status === "judging" && <Reading>reading it now</Reading>}
              </Paper>
              {session.status === "judging" && (
                <p className="mt-6 max-w-xl text-soft">
                  Every mark needs a quote, and a quote that isn&rsquo;t word for word in the answer
                  gets thrown out.
                </p>
              )}
              {session.status === "stalled" && <Stalled session={session} ownerKey={ownerKey} />}
            </>
          )}
        </section>

        <aside className="desk:col-start-2 desk:row-span-2 desk:row-start-1">
          <div className="desk:sticky desk:top-6">
            <Sheet
              ideas={session.concepts}
              flags={session.flags}
              warm={live?.warm ?? []}
              judging={session.status === "judging"}
              numbered={session.round > 0}
              active={active}
              onActive={setActive}
            />
          </div>
        </aside>

        {earlier.length > 0 && (
          <section aria-labelledby="earlier" className="min-w-0 desk:col-start-1">
            <h2 id="earlier" className={looks.h3}>
              Marked so far
            </h2>
            <div className="mt-5 space-y-8">
              {earlier.map((answer) => (
                <Page
                  key={answer.round}
                  number={answer.round + 1}
                  question={answer.question}
                  by={`${whose} (${howGiven(answer)})`}
                  text={answer.text}
                  marks={marksFor(session, answer.round, answer.text)}
                  active={active}
                  onActive={setActive}
                  stagger={160}
                />
              ))}
            </div>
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
    <div className="mt-6">
      <p role="alert" className={looks.notice}>
        {session.judgeError ?? "Couldn't reach the examiner."} Your answer is saved.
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
            Stop here and see the receipt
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
function Watching({ question, live }: { question: ReactNode; live: Live | null }) {
  const text = live?.text ?? "";
  return (
    <Paper tape holes>
      {question}
      <p className="hand text-[1.4rem] text-pencil">
        {live?.speaking && (
          <span
            aria-hidden="true"
            className="mr-2 inline-block size-2.5 animate-blink rounded-full bg-pen"
          />
        )}
        {live?.speaking ? "talking now" : text ? "typing an answer" : "hasn't started yet"}
      </p>
      <p className="min-h-[calc(var(--rule)*5)]" aria-live="polite">
        {text ? (
          <>
            {text}
            {live?.speaking && <span aria-hidden="true" className="caret" />}
          </>
        ) : (
          <span className="hand text-[1.45rem] text-pencil">
            their words will show up here as they answer.
          </span>
        )}
      </p>
    </Paper>
  );
}

function EndEarly({ session, ownerKey }: { session: Session; ownerKey: string }) {
  const finish = useMutation(api.sessions.finish);
  return (
    <p className="mt-2 text-soft">
      <button
        type="button"
        onClick={() => void finish({ sessionId: session.id, ownerKey }).catch(() => undefined)}
        className={looks.link}
      >
        Stop here and see the receipt
      </button>
    </p>
  );
}
