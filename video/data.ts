import { findQuote } from "../convex/lib/quotes";
import { findSample } from "../convex/lib/samples";
import { marksFor } from "../src/lib/marks";
import type { Session } from "../src/lib/types";
import raw from "./data/demo.json";

/**
 * The recorded exam the reel replays.
 *
 * data/demo.json is written by scripts/record-demo.mjs from one real sitting:
 * two answers spoken into the real transcriber, marked by the real examiner.
 * Nothing in it is edited by hand, and nothing here changes it. This file only
 * gives it types and works out where the marks go, with the same code the app
 * uses to draw them.
 */

export type SpokenWord = { text: string; start: number; end: number };

export type RecordedRound = {
  round: number;
  /** The question that was on screen for this answer. */
  question: string;
  /** What the transcriber made of the recording. This is what was handed in. */
  transcript: string;
  durationMs: number;
  words: SpokenWord[];
  /** Every change to the words on screen, and when it arrived. */
  partials: { atMs: number; text: string }[];
  /** How loud each tenth of a second of the recording was, from 0 to 1. */
  levels: number[];
  /** How long the examiner took, in milliseconds. */
  markedAfterMs: number;
  /** The exam as the page saw it once this answer was marked. */
  after: Session;
};

export type BuiltIdea = { id: string; label: string; source?: string };

type Recording = {
  recordedAt: string;
  rounds: RecordedRound[];
  final: Session;
  built: {
    notes: string | null;
    sheet: {
      model: string;
      attempts?: { ms: number }[];
      finished?: { ok: boolean; rubric?: { title: string; prompt: string; concepts: BuiltIdea[] } };
    };
  } | null;
};

export const demo = raw as unknown as Recording;

/** The finished exam, as the receipt shows it. */
export const session = demo.final;

/** The marks on each answer, placed by the app's own code. */
export const MARKS = session.answers.map((answer) => marksFor(session, answer.round, answer.text));

/** The sample's marking sheet. Only its signal words are used, for the "heard that" hint. */
export const rubric = findSample("vaccines");

export function provenAfter(round: number): number {
  return demo.rounds[round].after.concepts.filter((idea) => idea.status === "proven").length;
}

/** The exam the examiner wrote from the example notes. */
export const NOTES = demo.built?.notes ?? "";
export const BUILT = demo.built?.sheet.finished?.rubric ?? null;
const attempts = demo.built?.sheet.attempts ?? [];
export const BUILT_MS = attempts.length > 0 ? attempts[attempts.length - 1].ms : null;

/**
 * Where each idea's passage sits in the notes, found with the same check the
 * backend runs before it lets an idea onto an exam.
 */
export const PASSAGES = (BUILT?.concepts ?? [])
  .map((idea, index) => {
    const match = idea.source ? findQuote(NOTES, idea.source) : null;
    return match ? { index, start: match.start, end: match.end } : null;
  })
  .filter((passage) => passage !== null)
  .sort((a, b) => a.start - b.start);
