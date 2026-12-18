import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import { MAX_SPEAKING_SECONDS } from "../../convex/lib/limits";
import { CopyLink } from "../components/CopyLink";
import { Spinner } from "../components/Icons";
import { Link } from "../components/Link";
import { Sheet } from "../components/Sheet";
import { Shell, Turn } from "../components/Shell";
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
  sample: "A sample exam. Its marking sheet ships with Aloud.",
  notes:
    "Written by the AI examiner from pasted notes. Every idea below points at a passage of those notes, and the code checked that each passage was really there.",
  topic:
    "Drafted by the AI examiner from a topic name alone. Nothing checked this marking sheet against a source, so treat it as a first draft.",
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
          <h1 className={looks.h1}>This exam does not exist</h1>
          <p className="mt-3 text-soft">The link may be mistyped, or the exam was removed.</p>
          <Link href="/" className={`mt-6 ${looks.primary}`}>
            Go to the start
          </Link>
        </div>
      </Shell>
    );
  }

  // The sheet as it looks before the first answer: every box empty.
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
      <header className="pt-8 pb-8 sm:pt-12 sm:pb-10">
        <h1 className={looks.h1}>{exam.title}</h1>
        <p className="mt-2.5 max-w-2xl text-soft">{ORIGINS[exam.origin]}</p>
      </header>

      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-label="The exam" className="min-w-0">
          <Turn who="Examiner" sub="first question">
            <p className={looks.question}>{exam.question}</p>
          </Turn>

          <div className="mt-8 sm:pl-[7rem]">
            <button
              type="button"
              onClick={() => void start(exam.key)}
              disabled={starting !== null}
              className={`${looks.primary} px-5 py-3 text-lg`}
            >
              {starting !== null && <Spinner />}
              Start this exam
            </button>
            <p className="mt-3 max-w-lg text-[0.95rem] text-soft">
              You answer out loud or by typing. The examiner asks up to {exam.maxRounds} questions,
              and each answer can run for {MAX_SPEAKING_SECONDS / 60} minutes. No account is needed.
            </p>
            {error && (
              <p role="alert" className={`mt-4 max-w-lg ${looks.notice}`}>
                {error}
              </p>
            )}
            {exam.sourceUrl && (
              <p className="mt-3 text-[0.95rem] text-soft">
                The marking sheet follows{" "}
                <a href={exam.sourceUrl} target="_blank" rel="noreferrer" className={looks.link}>
                  this source
                </a>
                .
              </p>
            )}

            {attempts.length > 0 && (
              <section aria-labelledby="attempts" className="mt-12">
                <h2 id="attempts" className="font-bold">
                  Your attempts at this exam
                </h2>
                <ul className="mt-3 border-b border-line">
                  {attempts.map((attempt) => (
                    <li key={attempt.id} className="border-t border-line">
                      <Link
                        href={`/s/${attempt.id}`}
                        className="flex items-baseline justify-between gap-4 py-3 hover:bg-wash"
                      >
                        <span className="font-semibold">
                          {attempt.status === "done"
                            ? `${attempt.proven} of ${attempt.total} explained`
                            : "Not finished"}
                        </span>
                        <span className="text-[0.95rem] text-soft">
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
