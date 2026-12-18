import { asSentence } from "../lib/text";
import type { Session } from "../lib/types";
import { Link } from "./Link";

/**
 * The receipt: what was proven, in the learner's own words.
 *
 * Nothing here is the AI's opinion alone. Every quote was found word for word
 * in the transcript before it was allowed onto this page.
 */

const ENDINGS: Record<NonNullable<Session["finishReason"]>, string> = {
  "all-proven": "Every idea explained.",
  rounds: "Stopped after the last follow-up question.",
  "ended-early": "Ended early by the learner.",
};

export function Receipt({ session, isOwner }: { session: Session; isOwner: boolean }) {
  const proven = session.concepts.filter((idea) => idea.status === "proven");
  const open = session.concepts.filter((idea) => idea.status !== "proven");
  const spoken = session.answers.filter((answer) => answer.via === "voice").length;
  const typed = session.answers.length - spoken;
  const date = new Date(session.endedAt ?? session.startedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const how = [spoken > 0 && `${spoken} spoken`, typed > 0 && `${typed} typed`]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="mx-auto max-w-2xl">
      <article className="animate-rise rounded-sm bg-card px-6 py-8 shadow-[0_1px_0_var(--color-line),0_18px_40px_-24px_rgb(29_27_22/0.45)] sm:px-10 sm:py-10">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-soft">Aloud · Receipt</p>
        <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">{session.title}</h1>
        <p className="mt-2 font-mono text-sm text-soft">
          {date} · {session.answers.length} {session.answers.length === 1 ? "answer" : "answers"}
          {how && ` (${how})`}
        </p>

        <Rule />

        <div className="flex items-end justify-between gap-4">
          <p className="font-mono text-sm uppercase tracking-widest text-soft">Ideas explained</p>
          <p className="font-serif text-5xl leading-none tabular-nums">
            {proven.length}
            <span className="text-faint"> / {session.concepts.length}</span>
          </p>
        </div>
        {session.finishReason && (
          <p className="mt-2 text-sm text-soft">{ENDINGS[session.finishReason]}</p>
        )}

        {proven.length > 0 && (
          <>
            <Rule />
            <h2 className="font-mono text-xs uppercase tracking-widest text-proven">
              Proven, in their own words
            </h2>
            <ul className="mt-4 space-y-5">
              {proven.map((idea) => (
                <li key={idea.id}>
                  <p className="font-medium">{idea.label}</p>
                  <blockquote className="mt-1.5 border-l-2 border-proven pl-3 font-serif text-xl leading-snug italic">
                    &ldquo;{idea.quote}&rdquo;
                  </blockquote>
                  {idea.round !== null && (
                    <p className="mt-1 font-mono text-xs text-soft">from answer {idea.round + 1}</p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        {open.length > 0 && (
          <>
            <Rule />
            <h2 className="font-mono text-xs uppercase tracking-widest text-soft">Not shown yet</h2>
            <ul className="mt-4 space-y-5">
              {open.map((idea) => (
                <li key={idea.id}>
                  <p className="font-medium">
                    {idea.label}
                    <span className="ml-2 font-mono text-xs font-normal text-soft">
                      {idea.status === "wrong"
                        ? "said incorrectly"
                        : idea.status === "mentioned"
                          ? "mentioned only"
                          : "not covered"}
                    </span>
                  </p>
                  {idea.status === "wrong" && idea.quote && (
                    <blockquote className="mt-1.5 border-l-2 border-wrong pl-3 font-serif text-lg leading-snug italic">
                      &ldquo;{idea.quote}&rdquo;
                    </blockquote>
                  )}
                  {idea.status === "wrong" && idea.note && (
                    <p className="mt-1 text-sm text-wrong">{asSentence(idea.note)}</p>
                  )}
                  {idea.detail && (
                    <p className="mt-1.5 text-sm leading-relaxed text-soft">
                      <span className="font-medium text-ink">A full explanation covers:</span>{" "}
                      {idea.detail}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        {session.flags.length > 0 && (
          <>
            <Rule />
            <h2 className="font-mono text-xs uppercase tracking-widest text-wrong">
              Common mistakes that came up
            </h2>
            <ul className="mt-4 space-y-5">
              {session.flags.map((flag) => (
                <li key={flag.id}>
                  <p className="font-medium">{flag.label}</p>
                  <blockquote className="mt-1.5 border-l-2 border-wrong pl-3 font-serif text-lg leading-snug italic">
                    &ldquo;{flag.quote}&rdquo;
                  </blockquote>
                  {flag.note && <p className="mt-1 text-sm text-soft">{asSentence(flag.note)}</p>}
                </li>
              ))}
            </ul>
          </>
        )}

        <Rule />
        <h2 className="font-mono text-xs uppercase tracking-widest text-soft">
          How this was checked
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-soft">
          An AI examiner read the transcript and had to back each verdict with a quote. Every quote
          on this receipt was then found, word for word, in what was actually said.{" "}
          {session.rejectedQuotes > 0
            ? `${session.rejectedQuotes} ${
                session.rejectedQuotes === 1 ? "claim was" : "claims were"
              } thrown out because the quote could not be found.`
            : "No claim had to be thrown out."}
        </p>
        {session.judgedBy && (
          <p className="mt-2 font-mono text-xs text-soft">Examiner model: {session.judgedBy}</p>
        )}
      </article>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
          href="/"
          className="rounded-full bg-ink px-5 py-2.5 font-medium text-paper transition hover:bg-ink/85"
        >
          {isOwner ? "Explain another topic" : "Try it yourself"}
        </Link>
      </div>
    </div>
  );
}

function Rule() {
  return <hr className="my-7 border-t-2 border-dashed border-line" />;
}
