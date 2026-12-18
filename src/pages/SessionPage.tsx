import { useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import { AnswerPanel } from "../components/AnswerPanel";
import { Ideas } from "../components/Ideas";
import { Link } from "../components/Link";
import { Receipt } from "../components/Receipt";
import { Shell, Spinner } from "../components/Shell";
import { messageFrom } from "../lib/errors";
import { ownerKeyFor } from "../lib/owner";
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
          <Spinner /> Opening the session…
        </p>
      </Shell>
    );
  }

  if (session === null) {
    return (
      <Shell>
        <div className="py-16">
          <h1 className="font-serif text-4xl">This session does not exist</h1>
          <p className="mt-3 text-soft">The link may be mistyped, or the session was removed.</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-paper"
          >
            Start a new one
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

  return (
    <Shell aside={<CopyLink label="Copy watch link" />}>
      <div className="mb-6">
        <p className="font-mono text-xs uppercase tracking-widest text-soft">
          {ownerKey ? "Your oral exam" : "Watching live"}
        </p>
        <h1 className="mt-1.5 font-serif text-3xl leading-tight sm:text-4xl">{session.title}</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="space-y-5">
          <div className="rounded-2xl bg-ink p-6 text-paper">
            <p className="font-mono text-xs uppercase tracking-widest text-paper/60">
              The examiner asks · answer {session.round + 1} of up to {session.maxRounds}
            </p>
            <p className="mt-3 font-serif text-2xl leading-snug">{session.question}</p>
          </div>

          {session.status === "judging" && <Checking />}
          {session.status === "stalled" && <Stalled session={session} ownerKey={ownerKey} />}
          {session.status === "answering" &&
            (ownerKey ? (
              <AnswerPanel
                key={session.round}
                session={session}
                ownerKey={ownerKey}
                typing={typing}
                onTypingChange={setTyping}
              />
            ) : (
              <Watching live={live ?? null} />
            ))}

          {ownerKey && session.status === "answering" && session.round > 0 && (
            <EndEarly session={session} ownerKey={ownerKey} />
          )}
          <Transcript answers={session.answers} />
        </section>

        <aside>
          <Ideas
            concepts={session.concepts}
            warm={live?.warm ?? []}
            judging={session.status === "judging"}
          />
        </aside>
      </div>
    </Shell>
  );
}

function Checking() {
  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <p className="flex items-center gap-3 font-medium">
        <Spinner /> Checking the answer against each idea…
      </p>
      <p className="mt-2 text-sm leading-relaxed text-soft">
        The examiner has to back every verdict with a quote. A quote that is not word for word in
        what was said gets thrown out.
      </p>
    </div>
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
    <div className="rounded-2xl border border-wrong/40 bg-wrong-soft p-6">
      <p className="font-medium text-wrong">
        {session.judgeError ?? "The examiner could not be reached."}
      </p>
      <p className="mt-1 text-sm text-soft">The answer is saved. Nothing has been lost.</p>
      {ownerKey && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void run(() => retry({ sessionId: session.id, ownerKey }))}
            className="rounded-full bg-ink px-5 py-2.5 font-medium text-paper transition hover:bg-ink/85"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => void run(() => finish({ sessionId: session.id, ownerKey }))}
            className="rounded-full border border-ink/30 px-5 py-2.5 font-medium transition hover:border-ink"
          >
            End here and see the receipt
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-wrong">
          {error}
        </p>
      )}
    </div>
  );
}

function Watching({ live }: { live: Live | null }) {
  const text = live?.text ?? "";
  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-soft">
        {live?.speaking && <span className="size-2 animate-breathe rounded-full bg-record" />}
        {live?.speaking ? "Speaking now" : text ? "Answering" : "Waiting for an answer"}
      </p>
      <p
        className={`mt-3 min-h-28 font-serif text-xl leading-relaxed ${text ? "" : "text-faint"}`}
        aria-live="polite"
      >
        {text || "Their words will appear here as they answer."}
      </p>
    </div>
  );
}

function EndEarly({ session, ownerKey }: { session: Session; ownerKey: string }) {
  const finish = useMutation(api.sessions.finish);
  return (
    <button
      type="button"
      onClick={() => void finish({ sessionId: session.id, ownerKey }).catch(() => undefined)}
      className="text-sm text-soft underline decoration-line underline-offset-4 hover:decoration-ink"
    >
      End here and see the receipt
    </button>
  );
}

function Transcript({ answers }: { answers: Session["answers"] }) {
  if (answers.length === 0) return null;
  return (
    <details className="rounded-2xl border border-line bg-card px-5 py-4">
      <summary className="cursor-pointer font-medium">
        What has been said so far ({answers.length} {answers.length === 1 ? "answer" : "answers"})
      </summary>
      <ol className="mt-4 space-y-5">
        {answers.map((answer) => (
          <li key={answer.round}>
            <p className="font-mono text-xs text-soft">
              Answer {answer.round + 1} · {answer.via === "voice" ? "spoken" : "typed"}
            </p>
            <p className="mt-1 text-sm text-soft">{answer.question}</p>
            <p className="mt-1.5 whitespace-pre-wrap font-serif text-lg leading-relaxed">
              {answer.text}
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}

function CopyLink({ label }: { label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", window.location.href);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="rounded-full border border-ink/25 px-4 py-2 text-sm font-medium transition hover:border-ink"
    >
      {copied ? "Link copied" : label}
    </button>
  );
}
