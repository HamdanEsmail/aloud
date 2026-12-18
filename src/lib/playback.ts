import { tokenize } from "../../convex/lib/text";
import { mistakeRef, type Mark } from "./marks";
import type { Flag, Idea } from "./types";

/**
 * Playing an exam back.
 *
 * A finished exam is a list of answers with marks on them. To play it back,
 * that list is turned into "frames": moments in time, each saying how much of
 * which answer is on screen and how many of its marks have been drawn. A timer
 * (see usePlayback.ts) then walks through the frames. The same code plays the
 * example on the home page and the replay on a receipt.
 *
 * Nothing in this file needs a browser, so all of it is covered by tests.
 */

export type Frame = {
  /** Milliseconds from the start. */
  at: number;
  /** Which answer is being shown (0 is the first). */
  round: number;
  /** Characters and words of that answer on screen so far. */
  chars: number;
  words: number;
  /**
   * asking    the question has just appeared
   * speaking  the answer is arriving, word by word
   * marking   the answer is complete and the examiner is reading it
   * marked    the marks are being drawn
   */
  phase: "asking" | "speaking" | "marking" | "marked";
  /** How many of this answer's marks have been drawn. */
  marks: number;
};

export type PlayedAnswer = {
  text: string;
  /** How many marks the answer has. */
  marks: number;
  /** When each word finished being spoken, in milliseconds. Missing for typed answers. */
  pace?: number[];
};

const WORD_MS = 150;
const ASK_MS = 800;
const THINK_MS = 1100;
const MARK_MS = 520;
const REST_MS = 1000;
/** In the calm version, how long a marked answer stays up before the next question. */
const READ_MS = 2600;

export function buildFrames(answers: PlayedAnswer[]): Frame[] {
  const frames: Frame[] = [];
  let at = 0;

  answers.forEach((answer, round) => {
    const tokens = tokenize(answer.text);
    const all = { round, chars: answer.text.length, words: tokens.length };
    frames.push({ at, round, chars: 0, words: 0, phase: "asking", marks: 0 });
    at += ASK_MS;

    let spoken = 0;
    tokens.forEach((token, index) => {
      spoken = answer.pace?.[index] ?? (index + 1) * WORD_MS;
      const last = index === tokens.length - 1;
      frames.push({
        at: at + spoken,
        round,
        // The last word brings the closing punctuation with it.
        chars: last ? answer.text.length : token.end,
        words: index + 1,
        phase: "speaking",
        marks: 0,
      });
    });
    at += spoken + 450;

    frames.push({ at, ...all, phase: "marking", marks: 0 });
    at += THINK_MS;
    for (let drawn = 0; drawn <= answer.marks; drawn++) {
      frames.push({ at, ...all, phase: "marked", marks: drawn });
      at += drawn < answer.marks ? MARK_MS : REST_MS;
    }
  });
  return frames;
}

/**
 * The same playback for someone who has asked their device for less motion.
 * Nothing arrives word by word: each question appears, then its whole answer,
 * then all of that answer's marks together, with time to read them.
 */
export function calmFrames(frames: Frame[]): Frame[] {
  const calm: Frame[] = [];
  let at = 0;
  frames.forEach((frame, index) => {
    const next = frames[index + 1];
    const lastOfAnswer = !next || next.round !== frame.round;
    if (frame.phase === "asking") {
      calm.push({ ...frame, at });
      at += ASK_MS;
    } else if (frame.phase === "marking") {
      calm.push({ ...frame, at });
      at += THINK_MS;
    } else if (frame.phase === "marked" && lastOfAnswer) {
      calm.push({ ...frame, at });
      at += READ_MS;
    }
  });
  return calm;
}

/** How long a list of frames takes to play, in milliseconds. */
export function lengthOf(frames: Frame[]): number {
  return frames.length === 0 ? 0 : frames[frames.length - 1].at + REST_MS;
}

/**
 * Turns the times at which words were really spoken into a pace for playback:
 * a little faster than life, with long silences shortened. The transcriber's
 * word list and the final text can differ slightly (it writes "5" where the
 * word list says "five"), so words are matched by position, not by spelling.
 */
export function paceFrom(
  wordCount: number,
  spoken: { start: number; end: number }[],
  speed = 1.5,
): number[] {
  if (wordCount === 0 || spoken.length === 0) return [];
  const ends: number[] = [];
  let elapsed = 0;
  let previousEnd = spoken[0].start;
  for (const word of spoken) {
    const silence = Math.min(Math.max(word.start - previousEnd, 0), 500);
    const length = Math.min(Math.max(word.end - word.start, 60), 900);
    elapsed += silence + length;
    previousEnd = word.end;
    ends.push(elapsed / speed);
  }
  return Array.from(
    { length: wordCount },
    (_, index) => ends[Math.min(ends.length - 1, Math.floor((index * ends.length) / wordCount))],
  );
}

/**
 * The marking sheet as it stood at one frame: only the marks drawn so far, and
 * only the verdicts those marks belong to. With no frame it is the finished
 * exam, unchanged.
 */
export function atFrame(
  ideas: Idea[],
  flags: Flag[],
  marks: Mark[][],
  frame: Frame | null,
): { ideas: Idea[]; flags: Flag[]; marks: Mark[][] } {
  if (!frame) return { ideas, flags, marks };

  const drawn = marks.map((list, round) => {
    if (round < frame.round) return list;
    return round === frame.round && frame.phase === "marked" ? list.slice(0, frame.marks) : [];
  });
  const visible = new Set(drawn.flat().map((mark) => mark.refId));
  const marked = new Set(marks.flat().map((mark) => mark.refId));
  // A verdict with no passage to point at appears once all the marks are down.
  const finished =
    frame.round === marks.length - 1 &&
    frame.phase === "marked" &&
    frame.marks >= (marks[frame.round]?.length ?? 0);
  const shown = (refId: string) => (marked.has(refId) ? visible.has(refId) : finished);

  return {
    ideas: ideas.map((idea) =>
      shown(idea.id) ? idea : { ...idea, status: "idle", quote: null, note: null, round: null },
    ),
    flags: flags.filter((flag) => shown(mistakeRef(flag.id))),
    marks: drawn,
  };
}
