import { warmIds } from "../../convex/lib/signals";
import { Spinner } from "../../src/components/Icons";
import { Paper, Score } from "../../src/components/Paper";
import { ArrowLeft } from "../../src/components/Pen";
import { Page, Reading } from "../../src/components/Script";
import { Sheet } from "../../src/components/Sheet";
import { looks } from "../../src/lib/looks";
import { atFrame, type Frame } from "../../src/lib/playback";
import { howGiven } from "../../src/lib/text";
import { demo, MARKS, provenAfter, rubric, session } from "../data";
import { arrive, clamp, clockFace, depart, mix, prog, type SceneProps } from "../lib";
import { Phone, Scrawl } from "../parts";
import { EXAM } from "../timeline";

/**
 * The exam itself, replayed from the recording.
 *
 * The page, the list of ideas, the marks and the score are the app's own
 * components (src/components), fed the recorded exam. The words arrive in the
 * order and at the pace the transcriber sent them, sped up by the amount the
 * screen says. The marks are placed by the app's own code, from the examiner's
 * real verdicts.
 */

const TOTAL = session.concepts.length;

/** What the transcriber had sent back by this moment of the recording. */
function heardBy(index: number, audioMs: number): string {
  let text = "";
  for (const partial of demo.rounds[index].partials) {
    if (partial.atMs > audioMs) break;
    text = partial.text;
  }
  return text;
}

/** How loud the recording was at this moment, smoothed between measurements. */
function loudnessAt(index: number, audioMs: number): number {
  const levels = demo.rounds[index].levels;
  const at = clamp(audioMs / 100, 0, levels.length - 1);
  const before = levels[Math.floor(at)] ?? 0;
  const after = levels[Math.ceil(at)] ?? before;
  return mix(before, after, at - Math.floor(at));
}

/** One answer's page: the question, the words arriving, then the marks. */
function AnswerPage({ t, index, drawn }: { t: number; index: number; drawn: number }) {
  const times = EXAM.rounds[index];
  const round = demo.rounds[index];
  const answer = session.answers[index];
  const audioMs = (t - times.speak) * times.speed;
  const speaking = t >= times.speak && t < times.speakEnd;
  const handedIn = t >= times.read;
  const text = t < times.speak ? "" : speaking ? heardBy(index, audioMs) : answer.text;

  // The score's place in the corner is kept from the start, so no word moves when it is written.
  const corner = (
    <span
      className="float-right ml-3 flex flex-col items-center"
      style={{ width: "8.25rem", height: "calc(var(--rule) * 4)" }}
    >
      {t >= times.score && (
        <span style={{ display: "block", width: "100%", fontSize: "3.6rem", rotate: "-6deg" }}>
          <Score proven={provenAfter(index)} total={TOTAL} className="w-full" />
        </span>
      )}
    </span>
  );

  const waiting =
    t < times.press
      ? "your words will show up here as you talk."
      : t < times.speak
        ? "opening the mic…"
        : "nothing yet. I'm listening.";

  return (
    <>
      {handedIn ? (
        <Page
          number={index + 1}
          question={round.question}
          by={`your answer (${howGiven(answer)})`}
          text={answer.text}
          marks={MARKS[index].slice(0, drawn)}
          all={MARKS[index]}
          stagger={0}
          corner={corner}
          className="exam-paper"
          tape
          holes
        >
          {t < times.marks && <Reading>reading it now</Reading>}
        </Page>
      ) : (
        <Paper tape holes className="exam-paper">
          {corner}
          <p className="font-bold">
            Q{index + 1}. {round.question}
          </p>
          <p className="hand text-[1.4rem] text-pencil">your answer, out loud:</p>
          <p>
            {text ? (
              <>
                {text}
                {speaking && <span aria-hidden="true" className="caret" />}
              </>
            ) : (
              <span className="hand text-[1.45rem] text-pencil">{waiting}</span>
            )}
          </p>
        </Paper>
      )}

      {/* The button and the clock under the page, as they are in the app. */}
      <div
        className="mt-6 flex items-center gap-x-5"
        style={{ opacity: 1 - prog(t, times.read - 150, 250) }}
      >
        <Button t={t} index={index} />
        {speaking ? (
          // The app's stylesheet lets every paragraph wrap, so "one line" is said on the paragraph itself.
          <p className="flex flex-none items-center gap-3" style={{ whiteSpace: "nowrap" }}>
            <span aria-hidden="true" className="flex h-6 items-center gap-[3px]">
              {[0.5, 0.8, 1, 0.8, 0.5].map((weight, bar) => (
                <span
                  key={bar}
                  className="h-full w-1 rounded-full bg-pen"
                  style={{
                    transform: `scaleY(${Math.max(0.14, Math.min(1, loudnessAt(index, audioMs) * 1.6) * weight)})`,
                  }}
                />
              ))}
            </span>
            <span className="hand text-[1.9rem] leading-none text-pen">{clockFace(audioMs / 1000)}</span>
            <span className="text-soft">of 2:00</span>
            <span className="hand text-pencil" style={{ marginLeft: 10, fontSize: "1.45rem" }}>
              (shown {times.speed} times faster)
            </span>
          </p>
        ) : (
          t < times.speak && (
            <p className="text-soft" style={{ whiteSpace: "nowrap" }}>
              Up to 2 minutes. Say it like you&rsquo;re telling a friend.
            </p>
          )
        )}
      </div>
    </>
  );
}

/** The one button, in the four states the app gives it. */
function Button({ t, index }: { t: number; index: number }) {
  const times = EXAM.rounds[index];
  const pressed = t >= times.press - 140 && t < times.press + 60;
  const base = "min-w-[12rem] text-lg";

  if (t < times.press + 60) {
    return (
      <span
        className={`${looks.primary} ${base}`}
        style={pressed ? { translate: "0 3px", boxShadow: "none" } : undefined}
      >
        <span aria-hidden="true" className="size-3 rounded-full bg-pen" />
        Start talking
      </span>
    );
  }
  if (t < times.speak) {
    return (
      <span className={`${looks.primary} ${base}`} style={{ opacity: 0.45 }}>
        <Spinner />
        Opening the mic
      </span>
    );
  }
  if (t < times.speakEnd) {
    return (
      <span className={`${looks.stop} ${base}`}>
        <span aria-hidden="true" className="size-3 rounded-[2px] bg-pen" />
        I&rsquo;m done
      </span>
    );
  }
  return (
    <span className={`${looks.primary} ${base}`} style={{ opacity: 0.45 }}>
      <Spinner />
      Handing it in
    </span>
  );
}

export function Exam({ t, len }: SceneProps) {
  const index = t >= EXAM.swap ? 1 : 0;
  const times = EXAM.rounds[index];
  const phase: Frame["phase"] = t < times.read ? "speaking" : t < times.marks ? "marking" : "marked";
  const drawn =
    phase === "marked"
      ? Math.min(MARKS[index].length, Math.floor((t - times.marks) / times.gap) + 1)
      : 0;

  // The list of ideas as it stood at this moment, worked out by the app's own playback code.
  const view = atFrame(session.concepts, session.flags, MARKS, {
    at: 0,
    round: index,
    chars: 0,
    words: 0,
    phase,
    marks: drawn,
  });

  // The "heard that" hint, from the same matcher the live page uses.
  const speaking = t >= times.speak && t < times.speakEnd;
  const provenNow = new Set(view.ideas.filter((idea) => idea.status === "proven").map((idea) => idea.id));
  const heard = speaking ? heardBy(index, (t - times.speak) * times.speed) : "";
  const warm =
    speaking && rubric
      ? warmIds(
          rubric.concepts.filter((concept) => !provenNow.has(concept.id)),
          heard,
        )
      : [];

  const landing = arrive(t, 0, 800);
  const leaving = depart(t, len - 480, 480);
  const watching = arrive(t, EXAM.phoneIn, 750) - depart(t, EXAM.phoneOut, 550);
  const firstAway = depart(t, EXAM.swap, 600);
  const secondIn = arrive(t, EXAM.rounds[1].enter, 750);
  const fullMarks = provenAfter(demo.rounds.length - 1) === TOTAL;

  return (
    <div
      className="scene"
      style={{ translate: `${mix(172, 0, watching)}px ${mix(1100, 0, landing) + leaving * 1150}px` }}
    >
      <p
        className="hand text-pencil"
        style={{ position: "absolute", left: 100, top: 20, fontSize: 33, opacity: prog(t, 900, 400) }}
      >
        a real exam, played back. the marks are the examiner&rsquo;s own.
      </p>

      {/* The first answer's page. It is put aside when the follow-up question arrives. */}
      {t < EXAM.swap + 620 && (
        <div
          style={{
            position: "absolute",
            left: 96,
            top: 84,
            width: 900,
            rotate: `${-0.7 - firstAway * 7}deg`,
            translate: `${firstAway * -260}px ${firstAway * -1050}px`,
          }}
        >
          <AnswerPage t={t} index={0} drawn={index === 0 ? drawn : MARKS[0].length} />
        </div>
      )}

      {/* The second answer's page. */}
      {t >= EXAM.rounds[1].enter && (
        <div
          style={{
            position: "absolute",
            left: 96,
            top: 84,
            width: 900,
            rotate: `${mix(5, 0.5, secondIn)}deg`,
            translate: `0 ${mix(1100, 0, secondIn)}px`,
          }}
        >
          <AnswerPage t={t} index={1} drawn={drawn} />
        </div>
      )}

      {/* The examiner's list, on its index card. Drawn a little smaller so the whole card fits. */}
      <div style={{ position: "absolute", left: 1046, top: 100, width: 440, rotate: "1.1deg" }}>
        <div style={{ zoom: 0.9 }}>
          <Sheet
            ideas={view.ideas}
            flags={view.flags}
            warm={warm}
            judging={phase === "marking"}
            numbered={index > 0}
            compact
          />
        </div>
      </div>

      {fullMarks && (
        <Scrawl t={t} at={EXAM.verdict} dur={750} size={84} style={{ left: 250, top: 820, rotate: "-3deg" }}>
          OK fine, you know this.
        </Scrawl>
      )}

      {/* Someone else's phone, open on the same exam's link. */}
      {watching > 0 && (
        <>
          <Scrawl
            t={t}
            at={EXAM.phoneIn + 650}
            dur={550}
            size={44}
            style={{ left: 1560, top: 58, rotate: "-3deg", opacity: clamp(watching * 2) }}
          >
            a friend, watching
          </Scrawl>
          <span
            style={{
              position: "absolute",
              left: 1500,
              top: 300,
              width: 60,
              height: 28,
              rotate: "180deg",
              color: "var(--color-pen)",
              opacity: prog(t, EXAM.phoneIn + 1100, 250) * clamp(watching * 2),
            }}
          >
            <ArrowLeft className="fill" />
          </span>
          <Phone
            style={{
              left: 1556,
              top: 122,
              rotate: `${mix(9, 2.5, watching)}deg`,
              translate: `${mix(520, 0, watching)}px 0`,
            }}
          >
            <p className="display" style={{ fontSize: "1.9rem", lineHeight: 1 }}>
              Aloud
            </p>
            <p className="text-soft" style={{ margin: "0.6rem 0 1rem", lineHeight: 1.3 }}>
              You&rsquo;re watching this one live. The words show up as they&rsquo;re said.
            </p>
            <Paper tape holes>
              <p className="font-bold">Q1. {demo.rounds[0].question}</p>
              <p className="hand text-[1.4rem] text-pencil">
                <span
                  aria-hidden="true"
                  className="mr-2 inline-block size-2.5 animate-blink rounded-full bg-pen"
                />
                talking now
              </p>
              <p>
                {index === 0 && speaking ? heard : session.answers[0].text}
                {index === 0 && speaking && <span aria-hidden="true" className="caret" />}
              </p>
            </Paper>
          </Phone>
        </>
      )}
    </div>
  );
}
