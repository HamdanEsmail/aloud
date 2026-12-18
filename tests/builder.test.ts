import { describe, expect, test } from "vitest";
import {
  buildExamRequest,
  finishExam,
  parseExamDraft,
  type ExamDraft,
} from "../convex/lib/builder";

/**
 * Writing an exam from notes: what the examiner proposes, and what the code
 * lets through. No network is used; the examiner's draft is written by hand.
 */

const NOTES = `Plants make their own food. In photosynthesis a leaf uses the energy of sunlight to turn
carbon dioxide and water into sugar. The green pigment chlorophyll is what absorbs the light.
Oxygen is released as a by-product, which is where the oxygen we breathe comes from.
The sugar is the plant's food: it is burned for energy or stored as starch.`;

function draft(overrides: Partial<ExamDraft> = {}): ExamDraft {
  return {
    title: "How plants make food.",
    question: "Explain how a plant makes its own food.",
    ideas: [
      {
        label: "Light supplies the energy",
        detail: "The leaf uses the energy of sunlight to drive the reaction.",
        signals: ["Sunlight", "energy", "sunlight", "a whole clause that nobody would say exactly"],
        source: "a leaf uses the energy of sunlight to turn",
      },
      {
        label: "Carbon dioxide and water go in",
        detail: "Carbon dioxide and water are the raw materials that are turned into sugar.",
        signals: ["carbon dioxide", "water"],
        source: "carbon dioxide and water into sugar",
      },
      {
        label: "Chlorophyll absorbs the light",
        detail: "The green pigment chlorophyll is what captures the light.",
        signals: ["chlorophyll", "green", "pigment"],
        source: "The green pigment chlorophyll is what absorbs the light",
      },
      {
        label: "Oxygen comes out",
        detail: "Oxygen is released as a by-product of the reaction.",
        signals: [],
        source: "Oxygen is released as a by-product",
      },
    ],
    mistakes: [
      {
        label: "Plants eat soil",
        detail: "Believing a plant's food comes up from the soil through its roots.",
      },
    ],
    problem: "",
    ...overrides,
  };
}

describe("reading the examiner's draft", () => {
  test("reads a draft wrapped in code fences", () => {
    const raw = "```json\n" + JSON.stringify(draft()) + "\n```";
    expect(parseExamDraft(raw)?.ideas).toHaveLength(4);
  });

  test("gives up on a reply that is not a marking sheet", () => {
    expect(parseExamDraft("I would rather not.")).toBeNull();
    expect(parseExamDraft('{"title":"No ideas list"}')).toBeNull();
  });

  test("a draft that names a problem and no ideas is still a reply", () => {
    const parsed = parseExamDraft(JSON.stringify(draft({ ideas: [], problem: "Only a shopping list." })));
    expect(parsed?.problem).toBe("Only a shopping list.");
  });
});

describe("turning a draft into an exam from notes", () => {
  test("keeps ideas whose passage is in the notes, with the notes' own wording", () => {
    const finished = finishExam(draft(), { notes: NOTES });
    if (!finished.ok) throw new Error("expected an exam");

    expect(finished.dropped).toBe(0);
    expect(finished.rubric.origin).toBe("notes");
    expect(finished.rubric.title).toBe("How plants make food");
    expect(finished.rubric.concepts.map((idea) => idea.id)).toEqual(["i1", "i2", "i3", "i4"]);
    // The line break inside the notes is tidied; the words are the notes' own.
    expect(finished.rubric.concepts[0].source).toBe("a leaf uses the energy of sunlight to turn");
    expect(finished.rubric.misconceptions.map((item) => item.id)).toEqual(["m1"]);
  });

  test("drops an idea the examiner cannot source, and counts it", () => {
    const invented = draft();
    invented.ideas[3].source = "roots drink sugar straight from the ground at night";
    const finished = finishExam(invented, { notes: NOTES });
    if (!finished.ok) throw new Error("expected an exam");

    expect(finished.dropped).toBe(1);
    expect(finished.rubric.concepts.map((idea) => idea.label)).not.toContain("Oxygen comes out");
  });

  test("throws the whole draft away when too little of it is in the notes", () => {
    const invented = draft();
    for (const idea of invented.ideas.slice(1)) idea.source = "words that are nowhere in the notes at all";
    expect(finishExam(invented, { notes: NOTES })).toEqual({ ok: false, reason: "not-in-the-notes" });
  });

  test("says so when there is nothing to examine", () => {
    const empty = draft({ ideas: [], problem: "This is a shopping list." });
    expect(finishExam(empty, { notes: NOTES })).toEqual({ ok: false, reason: "nothing-to-examine" });
  });

  test("makes its own ids, tidies signal words and removes repeats", () => {
    const messy = draft();
    messy.ideas.push({ ...messy.ideas[0] }); // the same idea twice
    const finished = finishExam(messy, { notes: NOTES });
    if (!finished.ok) throw new Error("expected an exam");

    expect(finished.rubric.concepts).toHaveLength(4);
    expect(finished.rubric.concepts[0].signals).toEqual(["sunlight", "energy"]);
    // An idea that came with no signal words gets the longer words of its label.
    expect(finished.rubric.concepts[3].signals).toEqual(["oxygen", "comes"]);
  });

  test("swaps the special hyphens a model writes for ordinary ones", () => {
    const fancy = draft({ title: "Why re\u2011reading feels effective" });
    fancy.ideas[0].label = "Light\u2010driven energy";
    const finished = finishExam(fancy, { notes: NOTES });
    if (!finished.ok) throw new Error("expected an exam");
    expect(finished.rubric.title).toBe("Why re-reading feels effective");
    expect(finished.rubric.concepts[0].label).toBe("Light-driven energy");
  });

  test("never keeps more than six ideas", () => {
    const many = draft();
    const base = many.ideas[0];
    many.ideas = Array.from({ length: 9 }, (_, index) => ({ ...base, label: `Idea number ${index}` }));
    const finished = finishExam(many, { notes: NOTES });
    if (!finished.ok) throw new Error("expected an exam");
    expect(finished.rubric.concepts).toHaveLength(6);
  });
});

describe("turning a draft into an exam from a topic name", () => {
  test("needs no passages, and is labelled as the examiner's own draft", () => {
    const unsourced = draft();
    for (const idea of unsourced.ideas) idea.source = "";
    const finished = finishExam(unsourced, { topic: "photosynthesis" });
    if (!finished.ok) throw new Error("expected an exam");

    expect(finished.rubric.origin).toBe("topic");
    expect(finished.rubric.concepts.every((idea) => idea.source === undefined)).toBe(true);
  });

  test("falls back to the topic name when the draft has no title or question", () => {
    const bare = draft({ title: "", question: "" });
    const finished = finishExam(bare, { topic: "photosynthesis" });
    if (!finished.ok) throw new Error("expected an exam");
    expect(finished.rubric.title).toBe("photosynthesis");
    expect(finished.rubric.prompt).toContain("photosynthesis");
  });
});

describe("what the examiner is sent", () => {
  test("notes are fenced off from the instructions", () => {
    const request = buildExamRequest({ notes: NOTES });
    expect(request).toContain("----------\nPlants make their own food.");
    expect(request).not.toContain("There are no notes");
  });

  test("a topic alone asks for no passages", () => {
    const request = buildExamRequest({ topic: "photosynthesis" });
    expect(request).toContain("There are no notes");
    expect(request).toContain('Leave every "source" empty');
  });
});
