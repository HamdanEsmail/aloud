import { useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import { Shell, Spinner } from "../components/Shell";
import { messageFrom } from "../lib/errors";
import { newOwnerKey, rememberOwnerKey } from "../lib/owner";
import { navigate } from "../lib/router";

const STEPS = [
  {
    title: "Explain it out loud",
    body: "Pick a topic and say what you know, the way you would to a friend. You can type instead.",
  },
  {
    title: "Watch each idea light up",
    body: "An examiner checks what you said against the ideas that matter, then asks about what is missing.",
  },
  {
    title: "Keep the receipt",
    body: "You get a page that quotes your own words for every idea you proved. Share it with anyone.",
  },
];

export function Home() {
  const topics = useQuery(api.sessions.topics);
  const create = useMutation(api.sessions.create);
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Aloud: prove you understand it, out loud";
  }, []);

  async function start(topic: string) {
    setStarting(topic);
    setError(null);
    try {
      const ownerKey = newOwnerKey();
      const sessionId = await create({ exam: topic, ownerKey });
      rememberOwnerKey(sessionId, ownerKey);
      navigate(`/s/${sessionId}`);
    } catch (problem) {
      setError(messageFrom(problem));
      setStarting(null);
    }
  }

  return (
    <Shell>
      <section className="pt-8 pb-12 sm:pt-14 sm:pb-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-soft">
          An oral exam for anything you are learning
        </p>
        <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[1.05] tracking-tight sm:text-7xl">
          Prove you understand it, <em className="text-proven">out loud.</em>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-soft sm:text-xl">
          Reading something twice feels like knowing it. Explaining it is the test. Aloud listens,
          checks each idea against what you actually said, and gives you a receipt that quotes you.
        </p>
      </section>

      <section aria-labelledby="topics">
        <h2 id="topics" className="font-mono text-xs uppercase tracking-widest text-soft">
          Pick something to explain
        </h2>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-wrong-soft px-3.5 py-2.5 text-sm text-wrong">
            {error}
          </p>
        )}
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {topics === undefined && (
            <p className="flex items-center gap-3 text-soft">
              <Spinner /> Loading topics…
            </p>
          )}
          {topics?.map((topic) => (
            <button
              key={topic.slug}
              type="button"
              disabled={starting !== null}
              onClick={() => void start(topic.slug)}
              className="group flex flex-col rounded-2xl border border-line bg-card p-5 text-left transition hover:-translate-y-0.5 hover:border-ink hover:shadow-[0_14px_30px_-22px_rgb(29_27_22/0.6)] disabled:cursor-wait disabled:opacity-60"
            >
              <span className="font-serif text-2xl leading-snug">{topic.title}</span>
              <span className="mt-2 flex-1 text-sm leading-relaxed text-soft">{topic.blurb}</span>
              <span className="mt-5 flex items-center justify-between font-mono text-xs text-soft">
                {topic.ideas} ideas · about 3 minutes
                <span className="flex items-center gap-2 rounded-full bg-ink px-3.5 py-1.5 font-sans text-sm font-medium text-paper">
                  {starting === topic.slug && <Spinner />}
                  Start
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="how" className="mt-16">
        <h2 id="how" className="font-mono text-xs uppercase tracking-widest text-soft">
          How it works
        </h2>
        <ol className="mt-4 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-t-2 border-ink pt-4">
              <p className="font-mono text-sm text-soft">0{index + 1}</p>
              <p className="mt-1 font-serif text-2xl">{step.title}</p>
              <p className="mt-2 leading-relaxed text-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </Shell>
  );
}
