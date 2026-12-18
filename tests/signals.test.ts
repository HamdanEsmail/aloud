import { describe, expect, test } from "vitest";
import { SAMPLE_TOPICS } from "../convex/lib/samples";
import { isWarm, warmIds } from "../convex/lib/signals";
import { sameWordFamily, words } from "../convex/lib/text";

describe("sameWordFamily", () => {
  test.each([
    ["subscribe", "subscription"],
    ["antibody", "antibodies"],
    ["memory", "memories"],
    ["push", "pushes"],
    ["change", "changed"],
  ])("%s and %s are the same word", (a, b) => {
    expect(sameWordFamily(a, b)).toBe(true);
  });

  test.each([
    ["interest", "internet"],
    ["rate", "rat"],
    ["cell", "cellar"],
  ])("%s and %s are different words", (a, b) => {
    expect(sameWordFamily(a, b)).toBe(false);
  });
});

describe("isWarm", () => {
  const signals = ["subscribe", "listening", "live query"];

  test("one stray word is not enough", () => {
    expect(isWarm(signals, words("I was listening to the radio"))).toBe(false);
  });

  test("two different signal words are enough", () => {
    expect(isWarm(signals, words("the page subscribes and keeps listening"))).toBe(true);
  });

  test("one multi-word phrase is enough", () => {
    expect(isWarm(signals, words("it is a live query really"))).toBe(true);
  });
});

describe("warmIds on a sample topic", () => {
  const vaccines = SAMPLE_TOPICS.find((topic) => topic.slug === "vaccines")!;

  test("lights only the ideas that came up", () => {
    const said = "The vaccine has a harmless piece of the virus, and your body makes antibodies with its immune system.";
    expect(warmIds(vaccines.concepts, said).sort()).toEqual(["preview", "response"]);
  });

  test("lights nothing for unrelated talk", () => {
    expect(warmIds(vaccines.concepts, "I had pasta for lunch and then went for a walk.")).toEqual([]);
  });
});

describe("sample topics are well formed", () => {
  test.each(SAMPLE_TOPICS.map((topic) => [topic.slug, topic] as const))("%s", (_slug, topic) => {
    const ids = topic.concepts.map((concept) => concept.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(topic.concepts.length).toBeGreaterThanOrEqual(4);
    for (const concept of topic.concepts) {
      expect(concept.signals.length).toBeGreaterThanOrEqual(3);
      expect(concept.label.split(" ").length).toBeLessThanOrEqual(7);
    }
  });
});
