import { describe, expect, test } from "vitest";
import { marksFor, mistakeRef } from "../src/lib/marks";
import {
  atFrame,
  buildFrames,
  calmFrames,
  lengthOf,
  paceFrom,
  type Frame,
} from "../src/lib/playback";
import type { Flag, Idea } from "../src/lib/types";

/**
 * The page logic behind the marked script: where each highlight goes, and
 * what is on screen at each moment of a playback. No browser is needed.
 */

const ANSWER =
  "A vaccine shows your body a harmless piece of the germ. Your immune system makes antibodies. It also kills germs like an antibiotic.";

function idea(id: string, status: Idea["status"], quote: string | null, round: number | null): Idea {
  return { id, label: `Idea ${id}`, status, quote, note: null, round, detail: null, source: null };
}

const IDEAS: Idea[] = [
  idea("preview", "proven", "A vaccine shows your body a harmless piece of the germ", 0),
  idea("response", "proven", "Your immune system makes antibodies", 0),
  idea("memory", "mentioned", null, null),
  idea("later", "proven", "memory cells stay behind", 1),
];
const FLAGS: Flag[] = [
  {
    id: "cure",
    label: "Treating a vaccine as a cure",
    quote: "It also kills germs like an antibiotic",
    note: "",
    round: 0,
  },
];

describe("finding the marks in an answer", () => {
  test("each verdict's quote becomes a highlight, in reading order", () => {
    const marks = marksFor({ concepts: IDEAS, flags: FLAGS }, 0, ANSWER);

    expect(marks.map((mark) => mark.tag)).toEqual(["1", "2", "a"]);
    expect(marks.map((mark) => mark.kind)).toEqual(["proven", "proven", "wrong"]);
    expect(marks.map((mark) => ANSWER.slice(mark.start, mark.end))).toEqual([
      "A vaccine shows your body a harmless piece of the germ",
      "Your immune system makes antibodies",
      "It also kills germs like an antibiotic",
    ]);
    expect(marks[2].refId).toBe(mistakeRef("cure"));
  });

  test("a quote belongs only to the answer it came from", () => {
    const second = "After that some memory cells stay behind for years.";
    const marks = marksFor({ concepts: IDEAS, flags: FLAGS }, 1, second);
    expect(marks.map((mark) => mark.tag)).toEqual(["4"]);
  });

  test("a quote the transcript wrote slightly differently is still found", () => {
    const spoken = "Well, your immune system, it makes antibodies!";
    const ideas = [idea("response", "proven", "your immune system it makes antibodies", 0)];
    const [mark] = marksFor({ concepts: ideas, flags: [] }, 0, spoken);
    expect(spoken.slice(mark.start, mark.end)).toBe("your immune system, it makes antibodies");
  });

  test("a quote that is not in the answer draws nothing", () => {
    const ideas = [idea("response", "proven", "words that were never said at all", 0)];
    expect(marksFor({ concepts: ideas, flags: [] }, 0, ANSWER)).toEqual([]);
  });
});

describe("playing an exam back", () => {
  const second = "After that some memory cells stay behind for years.";
  const marks = [
    marksFor({ concepts: IDEAS, flags: FLAGS }, 0, ANSWER),
    marksFor({ concepts: IDEAS, flags: FLAGS }, 1, second),
  ];
  const frames = buildFrames([
    { text: ANSWER, marks: marks[0].length },
    { text: second, marks: marks[1].length },
  ]);
  const at = (wanted: Partial<Frame>) =>
    frames.find((frame) =>
      Object.entries(wanted).every(([key, value]) => frame[key as keyof Frame] === value),
    );

  test("time only moves forward, and every word and mark gets its own moment", () => {
    for (let index = 1; index < frames.length; index++) {
      expect(frames[index].at).toBeGreaterThanOrEqual(frames[index - 1].at);
    }
    const spoken = frames.filter((frame) => frame.round === 0 && frame.phase === "speaking");
    // One moment per word: the answer has 23 words, counted here by its spaces.
    expect(ANSWER.split(" ")).toHaveLength(23);
    expect(spoken).toHaveLength(23);
    expect(spoken.map((frame) => frame.words)).toEqual(spoken.map((_, index) => index + 1));
    expect(spoken[spoken.length - 1].chars).toBe(ANSWER.length);
    expect(frames.filter((frame) => frame.round === 0 && frame.phase === "marked")).toHaveLength(4);
  });

  test("while the first answer is being spoken, the sheet is blank", () => {
    const view = atFrame(IDEAS, FLAGS, marks, at({ round: 0, phase: "speaking" }) ?? null);
    expect(view.ideas.every((entry) => entry.status === "idle" && entry.quote === null)).toBe(true);
    expect(view.flags).toEqual([]);
    expect(view.marks).toEqual([[], []]);
  });

  test("verdicts appear one mark at a time", () => {
    const view = atFrame(IDEAS, FLAGS, marks, at({ round: 0, phase: "marked", marks: 1 }) ?? null);
    expect(view.ideas.map((entry) => entry.status)).toEqual(["proven", "idle", "idle", "idle"]);
    expect(view.marks[0]).toHaveLength(1);
    expect(view.flags).toEqual([]);
  });

  test("an earlier answer keeps its marks while a later one plays", () => {
    const view = atFrame(IDEAS, FLAGS, marks, at({ round: 1, phase: "speaking" }) ?? null);
    expect(view.ideas.map((entry) => entry.status)).toEqual(["proven", "proven", "idle", "idle"]);
    expect(view.flags).toHaveLength(1);
    expect(view.marks[0]).toHaveLength(3);
  });

  test("the last frame, and no frame at all, both show the finished exam", () => {
    const last = atFrame(IDEAS, FLAGS, marks, frames[frames.length - 1]);
    expect(last.ideas).toEqual(IDEAS);
    expect(atFrame(IDEAS, FLAGS, marks, null).ideas).toBe(IDEAS);
  });

  test("the calm version shows each answer whole and its marks together", () => {
    const calm = calmFrames(frames);

    // Three steps per answer: the question, the whole answer, all of its marks.
    expect(calm.map((frame) => `${frame.round} ${frame.phase} ${frame.marks}`)).toEqual([
      "0 asking 0",
      "0 marking 0",
      "0 marked 3",
      "1 asking 0",
      "1 marking 0",
      "1 marked 1",
    ]);
    expect(calm[1].chars).toBe(ANSWER.length);
    for (let index = 1; index < calm.length; index++) {
      expect(calm[index].at).toBeGreaterThan(calm[index - 1].at);
    }
    // It is shorter than the word-by-word version, and ends on the finished exam.
    expect(lengthOf(calm)).toBeLessThan(lengthOf(frames));
    expect(atFrame(IDEAS, FLAGS, marks, calm[calm.length - 1]).ideas).toEqual(IDEAS);
    expect(lengthOf([])).toBe(0);
  });
});

describe("the pace of a spoken answer", () => {
  test("follows the real timings, a little faster, with long silences cut short", () => {
    const pace = paceFrom(
      3,
      [
        { start: 0, end: 300 },
        { start: 300, end: 600 },
        { start: 5600, end: 5900 }, // five seconds of silence before the last word
      ],
      1.5,
    );
    expect(pace).toEqual([200, 400, 400 + (500 + 300) / 1.5]);
  });

  test("copes when the word list and the final text disagree on the number of words", () => {
    const spoken = Array.from({ length: 4 }, (_, index) => ({
      start: index * 300,
      end: index * 300 + 300,
    }));
    const pace = paceFrom(6, spoken);
    expect(pace).toHaveLength(6);
    for (let index = 1; index < pace.length; index++) {
      expect(pace[index]).toBeGreaterThanOrEqual(pace[index - 1]);
    }
    expect(paceFrom(5, [])).toEqual([]);
  });
});
