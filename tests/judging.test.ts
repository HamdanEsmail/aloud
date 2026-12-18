import { describe, expect, test } from "vitest";
import { applyVerdict, initialStates, parseJudgeOutput, score, type JudgeOutput } from "../convex/lib/judging";
import type { ConceptState, Rubric } from "../convex/lib/rubric";

const rubric: Rubric = {
  slug: "test",
  title: "Test topic",
  blurb: "",
  prompt: "Explain it.",
  concepts: [
    { id: "a", label: "First idea", detail: "", signals: ["alpha"] },
    { id: "b", label: "Second idea", detail: "", signals: ["beta"] },
    { id: "c", label: "Third idea", detail: "", signals: ["gamma"] },
  ],
  misconceptions: [{ id: "m1", label: "A common mistake", detail: "" }],
};

const answers = ["The page subscribes to the query and keeps listening for new results.", "I think the page asks the server again every five seconds."];

function output(partial: Partial<JudgeOutput>): JudgeOutput {
  return { concepts: [], misconceptions: [], nextQuestion: "", ...partial };
}

function run(out: JudgeOutput, previous: ConceptState[] = initialStates(rubric)) {
  return applyVerdict({ rubric, answers, previous, flagsSoFar: [], output: out });
}

describe("applyVerdict", () => {
  test("an explained idea with a real quote is proven, in the learner's own words", () => {
    const result = run(
      output({ concepts: [{ id: "a", verdict: "explained", quote: "the page subscribes to the query and keeps listening", why: "Clear." }] }),
    );
    expect(result.states[0]).toEqual({
      id: "a",
      status: "proven",
      quote: "The page subscribes to the query and keeps listening",
      note: "Clear.",
      round: 0,
    });
    expect(result.rejected).toBe(0);
  });

  test("an explained idea with an invented quote is not proven, and is counted", () => {
    const result = run(
      output({ concepts: [{ id: "a", verdict: "explained", quote: "the server tracks every query's dependencies carefully", why: "" }] }),
    );
    expect(result.states[0].status).toBe("mentioned");
    expect(result.states[0].quote).toBeUndefined();
    expect(result.rejected).toBe(1);
  });

  test("proof is never taken away by a later round", () => {
    const proven: ConceptState[] = [
      { id: "a", status: "proven", quote: "earlier words", note: "", round: 0 },
      { id: "b", status: "idle" },
      { id: "c", status: "idle" },
    ];
    const result = run(output({ concepts: [{ id: "a", verdict: "missing", quote: "", why: "" }] }), proven);
    expect(result.states[0]).toEqual(proven[0]);
  });

  test("a mistake with a real quote is flagged as wrong", () => {
    const result = run(
      output({ concepts: [{ id: "b", verdict: "wrong", quote: "the page asks the server again every five seconds", why: "It does not poll." }] }),
    );
    expect(result.states[1].status).toBe("wrong");
    expect(result.states[1].round).toBe(1);
  });

  test("a mistake can be repaired by a later correct explanation", () => {
    const wrong: ConceptState[] = [
      { id: "a", status: "wrong", quote: "bad", note: "", round: 0 },
      { id: "b", status: "idle" },
      { id: "c", status: "idle" },
    ];
    const result = run(
      output({ concepts: [{ id: "a", verdict: "explained", quote: "subscribes to the query and keeps listening", why: "" }] }),
      wrong,
    );
    expect(result.states[0].status).toBe("proven");
  });

  test("a verdict of missing leaves earlier progress alone", () => {
    const earlier: ConceptState[] = [
      { id: "a", status: "mentioned", note: "Named only." },
      { id: "b", status: "idle" },
      { id: "c", status: "idle" },
    ];
    const result = run(output({ concepts: [{ id: "a", verdict: "missing", quote: "", why: "" }] }), earlier);
    expect(result.states).toEqual(earlier);
  });

  test("an unproven claim of success does not erase a recorded mistake", () => {
    const wrong: ConceptState[] = [
      { id: "a", status: "wrong", quote: "bad", note: "", round: 0 },
      { id: "b", status: "idle" },
      { id: "c", status: "idle" },
    ];
    const result = run(
      output({ concepts: [{ id: "a", verdict: "explained", quote: "words that were never actually said here", why: "" }] }),
      wrong,
    );
    expect(result.states[0]).toEqual(wrong[0]);
    expect(result.rejected).toBe(1);
  });

  test("ideas the judge invents are ignored", () => {
    const result = run(output({ concepts: [{ id: "zzz", verdict: "explained", quote: "the page subscribes to the query", why: "" }] }));
    expect(result.states.map((state) => state.id)).toEqual(["a", "b", "c"]);
    expect(score(result.states)).toEqual({ proven: 0, total: 3 });
  });

  test("a misconception needs a real quote too", () => {
    const real = run(output({ misconceptions: [{ id: "m1", quote: "asks the server again every five seconds", why: "Polling." }] }));
    expect(real.flags).toHaveLength(1);
    expect(real.flags[0].label).toBe("A common mistake");

    const invented = run(output({ misconceptions: [{ id: "m1", quote: "it refreshes itself on a timer loop", why: "" }] }));
    expect(invented.flags).toHaveLength(0);
    expect(invented.rejected).toBe(1);
  });

  test("asks the judge's follow-up, or a fallback when it gives none", () => {
    expect(run(output({ nextQuestion: "  What happens after a change?  " })).nextQuestion).toBe("What happens after a change?");
    expect(run(output({})).nextQuestion).toBe("Can you tell me more about first idea?");
  });

  test("stops asking once everything is proven", () => {
    const all: ConceptState[] = rubric.concepts.map((concept) => ({ id: concept.id, status: "proven", quote: "q", note: "", round: 0 }));
    const result = run(output({ nextQuestion: "One more thing?" }), all);
    expect(result.allProven).toBe(true);
    expect(result.nextQuestion).toBeNull();
  });
});

describe("parseJudgeOutput", () => {
  test("reads plain JSON", () => {
    const parsed = parseJudgeOutput('{"concepts":[{"id":"a","verdict":"explained","quote":"q","why":"w"}],"misconceptions":[],"next_question":"Next?"}');
    expect(parsed?.concepts[0].verdict).toBe("explained");
    expect(parsed?.nextQuestion).toBe("Next?");
  });

  test("reads JSON wrapped in a code fence and chatter", () => {
    const parsed = parseJudgeOutput('Here you go:\n```json\n{"concepts":[{"id":"a","verdict":"MISSING","quote":"","why":""}],"misconceptions":[]}\n```');
    expect(parsed?.concepts[0].verdict).toBe("missing");
    expect(parsed?.nextQuestion).toBe("");
  });

  test("drops entries with an unknown verdict", () => {
    const parsed = parseJudgeOutput('{"concepts":[{"id":"a","verdict":"brilliant"},{"id":"b","verdict":"wrong","quote":"x","why":"y"}]}');
    expect(parsed?.concepts.map((entry) => entry.id)).toEqual(["b"]);
  });

  test("keeps a mistake the learner asserts and drops one they reject", () => {
    const parsed = parseJudgeOutput(
      JSON.stringify({
        concepts: [{ id: "a", verdict: "missing", quote: "", why: "" }],
        misconceptions: [
          { id: "asserted", quote: "it kills the germ directly", stance: "asserts", why: "w" },
          { id: "rejected", quote: "people think it is a cure but that is wrong", stance: "REJECTS", why: "w" },
          { id: "unlabelled", quote: "it gives you the illness", why: "w" },
        ],
        next_question: "",
      }),
    );
    // An entry with no stance comes from a model that ignored the field, so it
    // is kept: the quote check still applies to it.
    expect(parsed?.misconceptions.map((entry) => entry.id)).toEqual(["asserted", "unlabelled"]);
  });

  test("returns null for anything unusable", () => {
    expect(parseJudgeOutput("I cannot help with that.")).toBeNull();
    expect(parseJudgeOutput('{"concepts": "none"}')).toBeNull();
    expect(parseJudgeOutput("{not json}")).toBeNull();
  });
});
