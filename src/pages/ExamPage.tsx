import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import { MAX_SPEAKING_SECONDS } from "../../convex/lib/limits";
import { CopyLink } from "../components/CopyLink";
import { FromPage } from "../components/FromPage";
import { Spinner } from "../components/Icons";
import { Link } from "../components/Link";
import { Paper } from "../components/Paper";
import { Sheet } from "../components/Sheet";
import { Shell } from "../components/Shell";
import { looks } from "../lib/looks";
import { rememberedSessionIds } from "../lib/owner";
import { useStartExam } from "../lib/start";
import type { Exam, Idea } from "../lib/types";

/**
 * An exam before anyone sits it: its question and the ideas it listens for.
 * This is the page to send to a study group, because everyone who opens it
 * sits the same exam and gets their own receipt.
 */

const ORIGINS: Record<Exam["origin"], string> = {
  sample: "One of our samples. Its list of ideas ships with Aloud.",
  notes:
    "The AI examiner wrote this one from pasted notes. Every idea on the list points at a line in those notes, and code checked each line was really there.",
  topic:
    "The AI examiner drafted this one from a topic name alone. Nothing checked its list against a source, so treat it as a first draft.",
  link: "The AI examiner wrote this one from a web page. Every idea on the list points at a line on that page, and code checked each line was really there.",
};

export function ExamPage({ examKey }: { examKey: string }) {
  const exam = useQuery(api.exams.get, { key: examKey });
  const { start, starting, error } = useStartExam();

  const [ids] = useState(rememberedSessionIds);
  const mine = useQuery(api.sessions.summaries, ids.length > 0 ? { ids } : "skip");
  const attempts = (mine ?? [])
    .filter((attempt) => attempt.examKey === examKey)
    .sort((a, b) => b.startedAt - a.startedAt);

  const title = exam?.title;
  useEffect(() => {
    document.title = title ? `${title} · Aloud` : "Aloud";
  }, [title]);

  if (exam === undefined) {
    return (
      <Shell>
        <p className="flex items-center gap-3 py-16 text-soft">
          <Spinner /> Opening the exam
        </p>
      </Shell>
    );
  }

  if (exam === null) {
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

  // The list as it looks before the first answer: every box empty.
  const blank: Idea[] = exam.ideas.map((idea) => ({
    ...idea,
    status: "idle",
    quote: null,
    note: null,
    round: null,
    detail: null,
    source: null,
  }));

  return (
    <Shell aside={<CopyLink label="Copy exam link" />}>
      <header className="pt-7 pb-9 sm:pt-10">
        <h1 className={looks.h1}>{exam.title}</h1>
        <p className="mt-4 max-w-2xl text-soft">{ORIGINS[exam.origin]}</p>
        {exam.origin === "link" && exam.sourceUrl && (
          <FromPage
            url={exam.sourceUrl}
            title={exam.sourceTitle}
            cut={exam.sourceCut}
            className="mt-2 max-w-2xl text-soft"
          />
        )}
      </header>

      <div className="grid gap-x-10 gap-y-10 desk:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-label="The exam" className="min-w-0">
          <Paper tape holes>
            <p className="font-bold">Q1. {exam.question}</p>
            <p className="hand text-[1.45rem] text-pencil">
              your answer goes here. out loud is best.
            </p>
          </Paper>

          <div className="mt-7">
            <button
              type="button"
              onClick={() => void start(exam.key)}
              disabled={starting !== null}
              className={`${looks.primary} px-6 py-4 text-lg`}
            >
              {starting !== null ? (
                <Spinner />
              ) : (
                <span aria-hidden="true" className="size-3 rounded-full bg-pen" />
              )}
              OK, test me
            </button>
            <p className="mt-4 max-w-lg text-soft">
              Answer out loud, or type if you&rsquo;d rather. Up to {exam.maxRounds} questions,{" "}
              {MAX_SPEAKING_SECONDS / 60} minutes each. No sign-up.
            </p>
            {error && (
              <p role="alert" className={`mt-4 max-w-lg ${looks.notice}`}>
                {error}
              </p>
            )}
            {exam.sourceUrl && exam.origin !== "link" && (
              <p className="mt-3 text-soft">
                The list of ideas follows{" "}
                <a href={exam.sourceUrl} target="_blank" rel="noreferrer" className={looks.link}>
                  this source
                </a>
                .
              </p>
            )}

            {attempts.length > 0 && (
              <section aria-labelledby="attempts" className="mt-12 max-w-lg">
                <h2 id="attempts" className={looks.h3}>
                  Your tries at this one
                </h2>
                <ul className="mt-3 border-b-2 border-dashed border-line">
                  {attempts.map((attempt) => (
                    <li key={attempt.id} className="border-t-2 border-dashed border-line">
                      <Link
                        href={`/s/${attempt.id}`}
                        className="flex items-center justify-between gap-4 px-1 py-2.5 hover:bg-paper"
                      >
                        {attempt.status === "done" ? (
                          <span className="hand text-[1.7rem] text-pen">
                            <span aria-hidden="true">
                              {attempt.proven}/{attempt.total}
                            </span>
                            <span className="sr-only">
                              {attempt.proven} of {attempt.total} explained
                            </span>
                          </span>
                        ) : (
                          <span className="hand text-[1.45rem] text-pen">not finished</span>
                        )}
                        <span className="text-base text-soft">
                          {new Date(attempt.startedAt).toLocaleString(undefined, {
                            day: "numeric",
                            month: "short",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </section>

        <aside>
          <Sheet ideas={blank} />
        </aside>
      </div>
    </Shell>
  );
}
