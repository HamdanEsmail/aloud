import { ACCURACY_SET, type AccuracyCase, type Expected } from "./accuracySet";
import type { ConceptStatus, Rubric } from "./rubric";
import { findSample } from "./samples";
import { warmIds } from "./signals";

/**
 * Scoring for the accuracy measurement. Everything here is a pure function,
 * so the tests can check it and the server can run it for the script.
 *
 * A "tick" is credit for an idea. The question is simple: when the examiner
 * ticks an idea, did the learner really explain it? The keyword matcher that
 * drives the live hint is scored the same way, as a baseline to compare with.
 *
 *   ticks right   ticked, and the idea was explained
 *   ticks wrong   ticked, but the idea was not explained (credit not earned)
 *   ticks missed  explained, but not ticked
 *   precision     of the ticks given, the share that were right
 *   recall        of the ideas explained, the share that got a tick
 */

/** The keyword matcher's ticks: every idea whose signal words were heard. */
export function baselineTicks(rubric: Rubric, answer: string): string[] {
  return warmIds(rubric.concepts, answer);
}

/** One idea in one answer. */
export type ScoreRow = {
  caseId: string;
  conceptId: string;
  expected: Expected;
  /** The idea's final state after the examiner, or null when it was not measured. */
  examiner: ConceptStatus | null;
  /** True when the keyword matcher lit this idea. */
  keyword: boolean;
};

/** The common mistakes in one measured answer: the ones expected, and the ones raised. */
export type FlagRow = { caseId: string; expected: string[]; raised: string[] };

export type Tally = {
  ticksGiven: number;
  ticksRight: number;
  ticksWrong: number;
  ticksMissed: number;
  /** Null when no tick was given. */
  precision: number | null;
  /** Null when no idea was explained. */
  recall: number | null;
};

const EXPECTED: readonly Expected[] = ["explained", "mentioned", "wrong", "missing"];
const STATUSES: readonly ConceptStatus[] = ["proven", "mentioned", "wrong", "idle"];

/** Rows of expected marks, columns of the final states the examiner left. */
export type Table = Record<Expected, Record<ConceptStatus, number>>;

export type Score = {
  examiner: Tally & {
    /** Ideas the examiner was measured on. Rows without a result are left out. */
    measured: number;
    table: Table;
    flags: { caught: number; missed: number; unexpected: number };
  };
  keyword: Tally & { measured: number };
};

function tally(pairs: { ticked: boolean; truth: boolean }[]): Tally {
  const ticksGiven = pairs.filter((pair) => pair.ticked).length;
  const ticksRight = pairs.filter((pair) => pair.ticked && pair.truth).length;
  const ticksMissed = pairs.filter((pair) => !pair.ticked && pair.truth).length;
  const explained = ticksRight + ticksMissed;
  return {
    ticksGiven,
    ticksRight,
    ticksWrong: ticksGiven - ticksRight,
    ticksMissed,
    precision: ticksGiven === 0 ? null : ticksRight / ticksGiven,
    recall: explained === 0 ? null : ticksRight / explained,
  };
}

function emptyTable(): Table {
  const table = {} as Table;
  for (const expected of EXPECTED) {
    table[expected] = { proven: 0, mentioned: 0, wrong: 0, idle: 0 };
  }
  return table;
}

/**
 * Scores the examiner and the keyword matcher against the fixed marks.
 *
 * The keyword matcher is scored on every row. The examiner is scored only on
 * rows it was measured on (examiner is not null), and its common-mistake
 * flags come from `flagRows`, one per measured answer.
 */
export function score(rows: ScoreRow[], flagRows: FlagRow[] = []): Score {
  const measured = rows.filter((row) => row.examiner !== null);
  const table = emptyTable();
  for (const row of measured) {
    if (row.examiner !== null && STATUSES.includes(row.examiner)) table[row.expected][row.examiner]++;
  }

  let caught = 0;
  let missed = 0;
  let unexpected = 0;
  for (const entry of flagRows) {
    for (const id of entry.expected) {
      if (entry.raised.includes(id)) caught++;
      else missed++;
    }
    unexpected += entry.raised.filter((id) => !entry.expected.includes(id)).length;
  }

  return {
    examiner: {
      ...tally(
        measured.map((row) => ({ ticked: row.examiner === "proven", truth: row.expected === "explained" })),
      ),
      measured: measured.length,
      table,
      flags: { caught, missed, unexpected },
    },
    keyword: {
      ...tally(rows.map((row) => ({ ticked: row.keyword, truth: row.expected === "explained" }))),
      measured: rows.length,
    },
  };
}

/** What the examiner left for one answer, or null when it was not measured. */
export type CaseResult = {
  id: string;
  states: { id: string; status: ConceptStatus }[] | null;
  flags: string[];
};

/** One line of the per-answer table in the summary. */
export type CaseLine = {
  id: string;
  kind: string;
  expected: string[];
  /** Null when the examiner was not measured on this answer. */
  examiner: string[] | null;
  keyword: string[];
  examinerMatch: boolean | null;
  keywordMatch: boolean;
};

export function findCase(id: string): AccuracyCase {
  const found = ACCURACY_SET.find((entry) => entry.id === id);
  if (!found) throw new Error(`No accuracy case called "${id}"`);
  return found;
}

export function caseRubric(entry: AccuracyCase): Rubric {
  const rubric = findSample(entry.topic);
  if (!rubric) throw new Error(`The ${entry.topic} topic is missing`);
  return rubric;
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * Turns the examiner's results into the full report: the score and one line
 * per answer. The marks, the keyword matcher and the scoring all live on this
 * side, so the script that calls it holds no copy of any of them.
 */
export function report(results: CaseResult[]): { score: Score; cases: CaseLine[] } {
  const rows: ScoreRow[] = [];
  const flagRows: FlagRow[] = [];
  const cases: CaseLine[] = [];

  for (const result of results) {
    const entry = findCase(result.id);
    const rubric = caseRubric(entry);
    const keyword = baselineTicks(rubric, entry.answer);
    const status = (conceptId: string): ConceptStatus | null => {
      if (result.states === null) return null;
      return result.states.find((state) => state.id === conceptId)?.status ?? "idle";
    };

    for (const concept of rubric.concepts) {
      rows.push({
        caseId: entry.id,
        conceptId: concept.id,
        expected: entry.expected[concept.id] ?? "missing",
        examiner: status(concept.id),
        keyword: keyword.includes(concept.id),
      });
    }
    if (result.states !== null) {
      flagRows.push({ caseId: entry.id, expected: entry.flags, raised: result.flags });
    }

    const expected = rubric.concepts
      .filter((concept) => entry.expected[concept.id] === "explained")
      .map((concept) => concept.id);
    const examiner =
      result.states === null
        ? null
        : rubric.concepts.filter((concept) => status(concept.id) === "proven").map((concept) => concept.id);
    cases.push({
      id: entry.id,
      kind: entry.kind,
      expected,
      examiner,
      keyword,
      examinerMatch: examiner === null ? null : sameSet(examiner, expected),
      keywordMatch: sameSet(keyword, expected),
    });
  }

  return { score: score(rows, flagRows), cases };
}
