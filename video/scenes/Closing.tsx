import type { ReactNode } from "react";
import { Play } from "../../src/components/Icons";
import { Paper, Score } from "../../src/components/Paper";
import { Box, Tick, Underline } from "../../src/components/Pen";
import { looks } from "../../src/lib/looks";
import { BUILT, BUILT_MS, demo, NOTES, PASSAGES, provenAfter, session } from "../data";
import { arrive, depart, ease, inked, mix, prog, type SceneProps } from "../lib";
import { Scrawl } from "../parts";
import { LIVE_URL, REPO_URL } from "../timeline";

/**
 * The last two scenes: an exam written from your own notes, then the receipt
 * and where to find the app.
 */

/** When each idea is written on the card, and its passage highlighted in the notes. */
const ideaAt = (index: number) => 3000 + index * 620;

/** The pasted notes, with the passage each idea came from highlighted as the idea is written. */
function NotesText({ t }: { t: number }) {
  const headingEnd = Math.max(0, NOTES.indexOf("\n"));
  const pieces: ReactNode[] = [<strong key="heading">{NOTES.slice(0, headingEnd)}</strong>];
  let cursor = headingEnd;

  for (const passage of PASSAGES) {
    if (passage.start < cursor) continue;
    const at = ideaAt(passage.index);
    pieces.push(NOTES.slice(cursor, passage.start));
    pieces.push(
      <span
        key={passage.index}
        className="note-hl"
        style={{ backgroundSize: `${ease.out(prog(t, at, 520)) * 100}% 88%` }}
      >
        {NOTES.slice(passage.start, passage.end)}
      </span>,
      <span key={`tag-${passage.index}`} className="note-tag" style={{ opacity: prog(t, at + 360, 140) }}>
        {passage.index + 1}
      </span>,
    );
    cursor = passage.end;
  }
  pieces.push(NOTES.slice(cursor));
  return <p>{pieces}</p>;
}

export function Notes({ t, len }: SceneProps) {
  const leaving = depart(t, len - 450, 450);
  const pasted = arrive(t, 0, 750);
  const cardIn = ease.back(prog(t, 1700, 650));
  const ideas = BUILT?.concepts ?? [];
  const allFound = ideas.length > 0 && PASSAGES.length === ideas.length;
  const doneAt = ideaAt(ideas.length) + 250;

  return (
    <div className="scene" style={{ translate: `0 ${leaving * 1150}px` }}>
      <div
        style={{
          position: "absolute",
          left: 84,
          top: 78,
          width: 1010,
          rotate: `${mix(-5, -0.6, pasted)}deg`,
          translate: `0 ${mix(1100, 0, pasted)}px`,
        }}
      >
        <Paper tape holes className="notes-paper">
          <NotesText t={t} />
        </Paper>
        <Scrawl t={t} at={900} dur={450} size={52} style={{ left: 640, top: -54, rotate: "-3deg" }}>
          your notes, pasted in
        </Scrawl>
      </div>

      {BUILT && (
        <div
          className="card"
          style={{
            position: "absolute",
            left: 1150,
            top: 124,
            width: 680,
            padding: "24px 32px 30px",
            opacity: prog(t, 1700, 220),
            transform: `translateX(${mix(900, 0, cardIn)}px) rotate(1.3deg)`,
          }}
        >
          <p className="hand text-pen" style={{ fontSize: 38 }}>
            the exam it wrote
            {BUILT_MS !== null && (
              <span className="text-pencil"> in {(BUILT_MS / 1000).toFixed(1)} seconds</span>
            )}
          </p>
          <h3 className={looks.h3} style={{ marginTop: 6, fontSize: 44, lineHeight: 1.06 }}>
            {BUILT.title}
          </h3>
          <p
            className="hand text-pen"
            style={{
              marginTop: 18,
              paddingBottom: 2,
              borderBottom: "2px solid var(--color-margin)",
              fontSize: 36,
            }}
          >
            listening for&hellip;
          </p>
          <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
            {ideas.map((idea, index) => {
              const written = arrive(t, ideaAt(index), 380);
              return (
                <li
                  key={idea.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "11px 0",
                    borderBottom: "1px solid var(--color-rule)",
                    fontSize: 29,
                    fontWeight: 600,
                    lineHeight: 1.25,
                    opacity: written,
                    translate: `${mix(24, 0, written)}px 0`,
                  }}
                >
                  <span style={{ position: "relative", flex: "none", width: 28, height: 28 }} className="text-pencil">
                    <Box className="fill" />
                  </span>
                  <span>
                    <span className="hand text-pen" style={{ marginRight: 10, fontSize: 36 }}>
                      {index + 1}
                    </span>
                    {idea.label}
                  </span>
                </li>
              );
            })}
          </ol>
          {allFound && t >= doneAt && (
            <p
              className="hand text-pen"
              style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 10, fontSize: 40 }}
            >
              <Tick className="size-9" />
              every idea found in your notes
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const STAMP_DATE = new Date(session.endedAt ?? demo.recordedAt).toLocaleDateString("en-GB", {
  year: "numeric",
  month: "short",
  day: "numeric",
});
const LONG_DATE = new Date(session.endedAt ?? demo.recordedAt).toLocaleDateString("en-GB", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

export function Outro({ t }: SceneProps) {
  const total = session.concepts.length;
  const proven = provenAfter(demo.rounds.length - 1);
  const receiptIn = arrive(t, 0, 750);
  const receiptOut = depart(t, 4450, 500);
  const cardAt = 4900;
  const pop = ease.back(prog(t, cardAt, 700));

  return (
    <div className="scene">
      {/* The top of the receipt, laid out as the app lays it out. */}
      {t < 5000 && (
        <div
          className="card"
          style={{
            position: "absolute",
            left: 230,
            top: 150,
            width: 1460,
            padding: "44px 64px 54px",
            rotate: `${mix(4, -0.8, receiptIn) - receiptOut * 4}deg`,
            translate: `0 ${mix(1100, 0, receiptIn) - receiptOut * 1100}px`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p className="hand text-pen" style={{ fontSize: 46 }}>
                the receipt
              </p>
              <h1 className="display" style={{ margin: "8px 0 0", fontSize: 88, lineHeight: 1 }}>
                {session.title}
              </h1>
              <p
                className="hand text-pen"
                style={{
                  marginTop: 22,
                  fontSize: 64,
                  whiteSpace: "nowrap",
                  clipPath: inked(t, 1500, 650),
                  visibility: proven === total ? "visible" : "hidden",
                }}
              >
                OK fine, you know this.
              </p>
            </div>
            <div
              style={{
                flex: "none",
                width: 440,
                height: 330,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 26,
              }}
            >
              <span style={{ display: "block", width: 290, height: 200, fontSize: 126, rotate: "-6deg" }}>
                {t >= 800 && <Score proven={proven} total={total} className="w-full" />}
              </span>
              {t >= 2000 && (
                <p className="stamp big" style={{ fontSize: 27, opacity: prog(t, 2000, 110) }}>
                  Marked {STAMP_DATE}
                  <br />
                  quotes checked by code
                </p>
              )}
            </div>
          </div>

          <p className="text-soft" style={{ marginTop: 30, fontSize: 30 }}>
            Taken on {LONG_DATE} in {session.answers.length} answers, out loud. It ended when every idea
            was explained.
          </p>
          <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 26, fontSize: 30 }}>
            <span className={looks.primary}>Go again</span>
            <span className={looks.secondary}>
              <Play />
              Play it back
            </span>
            <span className={looks.link}>Copy receipt link</span>
          </div>
        </div>
      )}

      {/* The last card. */}
      {t >= cardAt && (
        <div style={{ position: "absolute", inset: 0, textAlign: "center", opacity: prog(t, cardAt, 280) }}>
          <span
            className="display"
            style={{
              position: "relative",
              display: "inline-block",
              marginTop: 92,
              fontSize: 250,
              lineHeight: 1,
              scale: String(mix(0.8, 1, pop)),
            }}
          >
            Aloud
            <span
              style={{
                position: "absolute",
                left: "1%",
                right: "-3%",
                bottom: -24,
                height: 36,
                color: "var(--color-pen)",
                clipPath: inked(t, cardAt + 500, 420),
              }}
            >
              <Underline className="fill" />
            </span>
          </span>

          {t >= cardAt + 700 && (
            <p
              className="display"
              style={{ margin: "74px 0 0", fontSize: 110, lineHeight: 1.05, opacity: prog(t, cardAt + 700, 300) }}
            >
              Now <span className="swipe">you say it.</span>
            </p>
          )}

          <p
            style={{
              margin: "58px 0 0",
              fontSize: 46,
              fontWeight: 600,
              opacity: prog(t, cardAt + 1500, 350),
            }}
          >
            {LIVE_URL ? `${LIVE_URL}  ·  ${REPO_URL}` : REPO_URL}
          </p>
          <p className="text-soft" style={{ margin: "14px 0 0", fontSize: 32, opacity: prog(t, cardAt + 1750, 350) }}>
            Built on Convex, AssemblyAI, Firecrawl and Sentry for Build Break, week 1.
          </p>
          <p
            className="hand text-pencil"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 40,
              fontSize: 34,
              lineHeight: 1.25,
              opacity: prog(t, cardAt + 2100, 400),
            }}
          >
            one real exam, sat on {LONG_DATE}, redrawn here with the app&rsquo;s own parts. not a screen
            recording.
            <br />
            the voice was a computer&rsquo;s. the words, their timing and every mark are what came back.
          </p>
        </div>
      )}
    </div>
  );
}
