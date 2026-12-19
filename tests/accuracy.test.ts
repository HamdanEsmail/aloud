import { describe, expect, test } from "vitest";
import { report, score, type ScoreRow } from "../convex/lib/accuracy";
import { ACCURACY_KINDS, ACCURACY_SET } from "../convex/lib/accuracySet";
import { MAX_ANSWER_CHARS, MIN_ANSWER_WORDS } from "../convex/lib/limits";
import { SAMPLE_TOPICS } from "../convex/lib/samples";
import { words } from "../convex/lib/text";

const TOPICS = ["live-sync", "vaccines", "compound-interest"] as const;

describe("the accuracy answer set", () => {
  test("has 36 answers, 12 per topic, with unique ids", () => {
    expect(ACCURACY_SET).toHaveLength(36);
    for (const topic of TOPICS) {
      expect(ACCURACY_SET.filter((entry) => entry.topic === topic)).toHaveLength(12);
    }
    const ids = ACCURACY_SET.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("every topic has each kind of answer exactly once", () => {
    for (const topic of TOPICS) {
      const kinds = ACCURACY_SET.filter((entry) => entry.topic === topic).map((entry) => entry.kind);
      expect([...kinds].sort()).toEqual([...ACCURACY_KINDS].sort());
    }
  });

  test.each(ACCURACY_SET.map((entry) => [entry.id, entry] as const))("%s is well formed", (_id, entry) => {
    const rubric = SAMPLE_TOPICS.find((topic) => topic.slug === entry.topic)!;
    expect(rubric).toBeDefined();

    // A mark for exactly the topic's ideas, no more and no fewer.
    const conceptIds = rubric.concepts.map((concept) => concept.id).sort();
    expect(Object.keys(entry.expected).sort()).toEqual(conceptIds);

    // Flags name real common mistakes of this topic.
    const mistakes = rubric.misconceptions.map((item) => item.id);
    for (const flag of entry.flags) expect(mistakes).toContain(flag);

    // Inside the app's own limits, and the length a spoken answer would be.
    const count = words(entry.answer).length;
    expect(count).toBeGreaterThanOrEqual(Math.max(MIN_ANSWER_WORDS, 25));
    expect(count).toBeLessThanOrEqual(90);
    expect(entry.answer.length).toBeLessThanOrEqual(MAX_ANSWER_CHARS);

    // Plain typing only: no curly quotes or long dashes.
    expect(entry.answer).not.toMatch(/[\u2018\u2019\u201c\u201d\u2013\u2014]/);
  });

  test("a myth answer states exactly one listed mistake, and other answers state none", () => {
    for (const entry of ACCURACY_SET) {
      expect(entry.flags).toHaveLength(entry.kind === "myth-plus-one" ? 1 : 0);
    }
  });
});

describe("score", () => {
  // Two answers of two ideas each, with known outcomes.
  const rows: ScoreRow[] = [
    { caseId: "a", conceptId: "x", expected: "explained", examiner: "proven", keyword: true },
    { caseId: "a", conceptId: "y", expected: "mentioned", examiner: "proven", keyword: false },
    { caseId: "b", conceptId: "x", expected: "explained", examiner: "mentioned", keyword: true },
    { caseId: "b", conceptId: "y", expected: "wrong", examiner: "wrong", keyword: true },
  ];

  test("counts ticks for the examiner and the keyword matcher", () => {
    const result = score(rows, [
      { caseId: "a", expected: ["myth"], raised: ["myth", "other"] },
      { caseId: "b", expected: ["myth"], raised: [] },
    ]);
    expect(result.examiner).toMatchObject({
      measured: 4,
      ticksGiven: 2,
      ticksRight: 1,
      ticksWrong: 1,
      ticksMissed: 1,
      precision: 0.5,
      recall: 0.5,
      flags: { caught: 1, missed: 1, unexpected: 1 },
    });
    expect(result.examiner.table.explained).toEqual({ proven: 1, mentioned: 1, wrong: 0, idle: 0 });
    expect(result.examiner.table.mentioned.proven).toBe(1);
    expect(result.examiner.table.wrong.wrong).toBe(1);
    expect(result.keyword).toMatchObject({
      measured: 4,
      ticksGiven: 3,
      ticksRight: 2,
      ticksWrong: 1,
      ticksMissed: 0,
      precision: 2 / 3,
      recall: 1,
    });
  });

  test("gives null, not a division by zero, when nothing was ticked or explained", () => {
    const result = score([
      { caseId: "c", conceptId: "x", expected: "missing", examiner: "idle", keyword: false },
    ]);
    expect(result.examiner.precision).toBeNull();
    expect(result.examiner.recall).toBeNull();
    expect(result.keyword.precision).toBeNull();
    expect(result.keyword.recall).toBeNull();
  });

  test("leaves rows the examiner was not measured on out of its numbers", () => {
    const result = score([{ caseId: "d", conceptId: "x", expected: "explained", examiner: null, keyword: true }]);
    expect(result.examiner).toMatchObject({ measured: 0, ticksGiven: 0, ticksMissed: 0, recall: null });
    expect(result.keyword).toMatchObject({ measured: 1, ticksRight: 1, recall: 1 });
  });
});

describe("report", () => {
  test("a dry report scores only the keyword matcher", () => {
    const { score: result, cases } = report(ACCURACY_SET.map((entry) => ({ id: entry.id, states: null, flags: [] })));
    expect(cases).toHaveLength(36);
    expect(result.examiner.measured).toBe(0);
    expect(result.keyword.measured).toBe(180);
    expect(cases.every((line) => line.examiner === null && line.examinerMatch === null)).toBe(true);
  });

  test("an examiner that proves exactly the explained ideas matches every answer", () => {
    const results = ACCURACY_SET.map((entry) => ({
      id: entry.id,
      states: Object.entries(entry.expected).map(([id, mark]) => ({
        id,
        status: mark === "explained" ? ("proven" as const) : ("idle" as const),
      })),
      flags: entry.flags,
    }));
    const { score: result, cases } = report(results);
    expect(cases.every((line) => line.examinerMatch)).toBe(true);
    expect(result.examiner).toMatchObject({ ticksWrong: 0, ticksMissed: 0, precision: 1, recall: 1 });
    expect(result.examiner.flags).toEqual({ caught: 3, missed: 0, unexpected: 0 });
  });

  test("rejects an unknown answer id", () => {
    expect(() => report([{ id: "nope-01", states: null, flags: [] }])).toThrow();
  });
});
