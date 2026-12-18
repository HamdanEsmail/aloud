import { findQuoteInAnswers } from "./quotes";
import type { ConceptState, Flag, JudgeOutput, Rubric, Verdict } from "./rubric";

export type { JudgeOutput, Verdict };

/**
 * The slow loop.
 *
 * After each answer the AI examiner reads the transcript and gives a verdict
 * per idea. This file decides what the app does with those verdicts. The rules
 * are deliberately strict and live in plain code, not in the prompt:
 *
 *   1. "Explained" and "wrong" only count when the quoted words are really in
 *      the transcript. Otherwise the verdict is thrown away and counted.
 *   2. Proof is never taken away by a later round.
 *   3. A mistake stays on the record until the idea is explained correctly.
 */

export type Outcome = {
  states: ConceptState[];
  flags: Flag[];
  /** Verdicts thrown away because their quote was not in the transcript. */
  rejected: number;
  /** The examiner's follow-up, or null when every idea is proven. */
  nextQuestion: string | null;
  allProven: boolean;
};

const VERDICTS: readonly Verdict[] = ["explained", "mentioned", "wrong", "missing"];
const MAX_ENTRIES = 40;

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Tidies a model's sentence into one short line. */
function tidy(value: string, max = 240): string {
  const line = value.replace(/\s+/g, " ").trim();
  return line.length > max ? line.slice(0, max - 1).trimEnd() + "…" : line;
}

/**
 * Reads the examiner's reply. Models occasionally wrap JSON in code fences or
 * add a sentence around it, so this finds the outermost object and checks its
 * shape field by field. Anything unusable returns null and the caller tries
 * another model.
 */
export function parseJudgeOutput(raw: string): JudgeOutput | null {
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  if (first < 0 || last <= first) return null;

  let data: unknown;
  try {
    data = JSON.parse(raw.slice(first, last + 1));
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const record = data as Record<string, unknown>;
  if (!Array.isArray(record.concepts)) return null;

  const concepts: JudgeOutput["concepts"] = [];
  for (const item of record.concepts.slice(0, MAX_ENTRIES)) {
    if (typeof item !== "object" || item === null) continue;
    const entry = item as Record<string, unknown>;
    const id = text(entry.id).trim();
    const said = text(entry.verdict).toLowerCase().trim();
    const verdict = VERDICTS.find((option) => option === said);
    if (!id || !verdict) continue;
    concepts.push({
      id,
      verdict,
      quote: text(entry.quote).slice(0, 600),
      why: tidy(text(entry.why)),
    });
  }

  const misconceptions: JudgeOutput["misconceptions"] = [];
  if (Array.isArray(record.misconceptions)) {
    for (const item of record.misconceptions.slice(0, MAX_ENTRIES)) {
      if (typeof item !== "object" || item === null) continue;
      const entry = item as Record<string, unknown>;
      const id = text(entry.id).trim();
      if (!id) continue;
      // The examiner marks a mistake the learner only mentioned in order to
      // correct it as "rejects". That is understanding, not a mistake.
      if (text(entry.stance).toLowerCase().trim() === "rejects") continue;
      misconceptions.push({
        id,
        quote: text(entry.quote).slice(0, 600),
        why: tidy(text(entry.why)),
      });
    }
  }

  return {
    concepts,
    misconceptions,
    nextQuestion: tidy(text(record.next_question ?? record.nextQuestion), 300),
  };
}

export function initialStates(rubric: Rubric): ConceptState[] {
  return rubric.concepts.map((concept) => ({ id: concept.id, status: "idle" as const }));
}

function fallbackQuestion(rubric: Rubric, states: ConceptState[]): string {
  const open = rubric.concepts.find(
    (concept) => states.find((state) => state.id === concept.id)?.status !== "proven",
  );
  const label = open ? open.label.charAt(0).toLowerCase() + open.label.slice(1) : "this";
  return `Can you tell me more about ${label}?`;
}

/**
 * Turns the examiner's verdicts into the new state of the concept map.
 *
 * `answers` holds only the learner's words, one entry per answer, so a quote
 * can never be matched against the examiner's own questions.
 */
export function applyVerdict(input: {
  rubric: Rubric;
  answers: string[];
  previous: ConceptState[];
  flagsSoFar: Flag[];
  output: JudgeOutput;
}): Outcome {
  const { rubric, answers, previous, flagsSoFar, output } = input;
  const said = new Map(output.concepts.map((entry) => [entry.id, entry]));
  let rejected = 0;

  const states: ConceptState[] = rubric.concepts.map((concept) => {
    const before: ConceptState = previous.find((state) => state.id === concept.id) ?? {
      id: concept.id,
      status: "idle",
    };
    if (before.status === "proven") return before;

    const entry = said.get(concept.id);
    if (!entry || entry.verdict === "missing") return before;

    if (entry.verdict === "mentioned") {
      return before.status === "wrong"
        ? before
        : { id: concept.id, status: "mentioned", note: tidy(entry.why) };
    }

    const match = findQuoteInAnswers(answers, entry.quote);
    if (!match) {
      rejected++;
      // No evidence, no verdict. The most we can say is that the idea came up.
      return entry.verdict === "explained" && before.status === "idle"
        ? { id: concept.id, status: "mentioned" }
        : before;
    }
    return {
      id: concept.id,
      status: entry.verdict === "explained" ? "proven" : "wrong",
      quote: match.text,
      note: tidy(entry.why),
      round: match.turn,
    };
  });

  const flags = [...flagsSoFar];
  for (const entry of output.misconceptions) {
    const known = rubric.misconceptions.find((item) => item.id === entry.id);
    if (!known || flags.some((flag) => flag.id === entry.id)) continue;
    const match = findQuoteInAnswers(answers, entry.quote);
    if (!match) {
      rejected++;
      continue;
    }
    flags.push({
      id: known.id,
      label: known.label,
      quote: match.text,
      note: tidy(entry.why),
      round: match.turn,
    });
  }

  const allProven = states.every((state) => state.status === "proven");
  const asked = tidy(output.nextQuestion, 300);
  return {
    states,
    flags,
    rejected,
    allProven,
    nextQuestion: allProven ? null : asked || fallbackQuestion(rubric, states),
  };
}

export function score(states: ConceptState[]): { proven: number; total: number } {
  return {
    proven: states.filter((state) => state.status === "proven").length,
    total: states.length,
  };
}
