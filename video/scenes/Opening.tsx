import { SAMPLE_TOPICS } from "../../convex/lib/samples";
import { Paper } from "../../src/components/Paper";
import { Underline } from "../../src/components/Pen";
import { looks } from "../../src/lib/looks";
import { arrive, depart, ease, inked, mix, prog, type SceneProps } from "../lib";
import { Scrawl } from "../parts";

/**
 * The first fifteen seconds: the feeling the app is about, its name, and how
 * you start.
 */

const BOAST = ["I've read my notes twice.", "I know this."];

/** A confident line typed on a clean page, and the examiner's reply to it. */
export function Hook({ t, len }: SceneProps) {
  const landing = arrive(t, 0, 750);
  const leaving = depart(t, len - 480, 480);
  const typed = [
    Math.floor(prog(t, 650, 1450) * BOAST[0].length),
    Math.floor(prog(t, 2500, 650) * BOAST[1].length),
  ];
  const onSecondLine = t >= 2400;

  return (
    <div className="scene">
      <div
        style={{
          position: "absolute",
          left: 330,
          top: 150,
          width: 1240,
          transform: `translateY(${mix(1000, 0, landing) + leaving * 1100}px) rotate(${
            mix(-7, -1.4, landing) + leaving * 5
          }deg)`,
        }}
      >
        <Paper tape holes className="hook-paper">
          <p>
            {BOAST[0].slice(0, typed[0])}
            {!onSecondLine && <span aria-hidden="true" className="caret" />}
          </p>
          <p>
            {BOAST[1].slice(0, typed[1])}
            {onSecondLine && <span aria-hidden="true" className="caret" />}
          </p>
        </Paper>

        <Scrawl t={t} at={3550} dur={750} size={150} style={{ right: 40, bottom: 56, rotate: "-7deg" }}>
          do you, though?
        </Scrawl>
        <span
          style={{
            position: "absolute",
            right: 70,
            bottom: 26,
            width: 640,
            height: 34,
            rotate: "-7deg",
            color: "var(--color-pen)",
            clipPath: inked(t, 4250, 320),
          }}
        >
          <Underline className="fill" />
        </span>
      </div>
    </div>
  );
}

/** The name, the line that goes with it, and a note in the margin. */
export function Title({ t, len }: SceneProps) {
  const pop = ease.back(prog(t, 120, 720));
  const leaving = depart(t, len - 420, 420);
  const line = arrive(t, 1250, 500);

  return (
    <div className="scene" style={{ opacity: 1 - leaving, translate: `0 ${leaving * -40}px` }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 118, textAlign: "center" }}>
        <span
          className="display"
          style={{
            position: "relative",
            display: "inline-block",
            fontSize: 350,
            lineHeight: 1,
            opacity: prog(t, 120, 260),
            scale: String(mix(0.78, 1, pop)),
          }}
        >
          Aloud
          <span
            style={{
              position: "absolute",
              left: "1%",
              right: "-3%",
              bottom: -30,
              height: 46,
              color: "var(--color-pen)",
              clipPath: inked(t, 760, 460),
            }}
          >
            <Underline className="fill" />
          </span>
        </span>
      </div>

      {t >= 1250 && (
        <p
          className="display"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 588,
            margin: 0,
            fontSize: 96,
            lineHeight: 1.1,
            textAlign: "center",
            opacity: line,
            translate: `0 ${mix(30, 0, line)}px`,
          }}
        >
          Think you know it? <span className="swipe">Say it out loud.</span>
        </p>
      )}

      <Scrawl t={t} at={2500} dur={700} size={66} style={{ left: 1180, top: 742, rotate: "-4deg" }}>
        page closed. no peeking.
      </Scrawl>
    </div>
  );
}

const SPOTS = [
  { left: 120, top: 205, lean: -3.2 },
  { left: 745, top: 150, lean: 1.4 },
  { left: 1370, top: 215, lean: -1.6 },
];
const CHOSEN = SAMPLE_TOPICS.findIndex((topic) => topic.slug === "vaccines");

/** Three sample exams dealt onto the desk, two sticky notes, and one exam picked. */
export function Pick({ t, len }: SceneProps) {
  const leaving = depart(t, len - 450, 450);
  const picked = arrive(t, 3250, 500);

  return (
    <div className="scene">
      {SAMPLE_TOPICS.slice(0, 3).map((topic, index) => {
        const spot = SPOTS[index];
        const dealt = ease.back(prog(t, 150 + index * 170, 620));
        const mine = index === CHOSEN;
        return (
          <div
            key={topic.slug}
            className="card"
            style={{
              position: "absolute",
              left: spot.left,
              top: spot.top,
              width: 430,
              minHeight: 300,
              padding: "30px 32px 26px",
              zIndex: mine ? 2 : 1,
              opacity: prog(t, 150 + index * 170, 200) * (mine ? 1 : mix(1, 0.4, picked)),
              transform: `translateY(${mix(900, 0, dealt) + leaving * (mine ? -900 : 900)}px) rotate(${
                spot.lean
              }deg) scale(${mine ? mix(1, 1.08, picked) : 1})`,
            }}
          >
            <p className="hand text-pen" style={{ fontSize: 34 }}>
              sample exam
            </p>
            <h3 className={looks.h3} style={{ marginTop: 6, fontSize: 40, lineHeight: 1.08 }}>
              {topic.title}
            </h3>
            <p className="text-soft" style={{ marginTop: 14, fontSize: 25, lineHeight: 1.35 }}>
              {topic.blurb}
            </p>
            <p className="hand text-pencil" style={{ marginTop: 14, fontSize: 32 }}>
              {topic.concepts.length} ideas to explain
            </p>
            {mine && (
              // The app's ring, stretched to go round the whole card and drawn as the clock moves.
              <svg
                viewBox="0 0 150 104"
                preserveAspectRatio="none"
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: -72,
                  top: -78,
                  width: "calc(100% + 144px)",
                  height: "calc(100% + 156px)",
                  overflow: "visible",
                }}
              >
                <path
                  pathLength={1}
                  d="M78 8C30 4 6 30 8 56c3 30 44 44 86 40 38-4 54-28 48-52C136 20 104 4 62 12"
                  fill="none"
                  stroke="var(--color-pen)"
                  strokeWidth={1.35}
                  strokeLinecap="round"
                  strokeDasharray={1}
                  strokeDashoffset={1 - ease.inOut(prog(t, 2250, 750))}
                  opacity={t >= 2250 ? 1 : 0}
                />
              </svg>
            )}
          </div>
        );
      })}

      {[
        { words: "or paste your own notes", left: 500, top: 640, lean: 3, at: 800 },
        { words: "or just name a topic", left: 1010, top: 672, lean: -4, at: 1000 },
      ].map((note) => {
        const stuck = ease.back(prog(t, note.at, 560));
        return (
          <p
            key={note.words}
            className="sticky-note hand"
            style={{
              position: "absolute",
              left: note.left,
              top: note.top,
              width: 380,
              margin: 0,
              padding: "30px 30px 34px",
              fontSize: 58,
              opacity: prog(t, note.at, 180) * mix(1, 0.6, picked),
              transform: `translateY(${mix(700, 0, stuck) + leaving * 900}px) rotate(${note.lean}deg)`,
            }}
          >
            {note.words}
          </p>
        );
      })}
    </div>
  );
}
