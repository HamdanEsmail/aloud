import { describe, expect, test } from "vitest";
import { findQuote, findQuoteInAnswers } from "../convex/lib/quotes";

const answer =
  "So basically the page doesn't just ask once. It subscribes to the query, and Convex keeps track of what data that query read.";

describe("findQuote", () => {
  test("finds words the learner really said, ignoring case and punctuation", () => {
    const match = findQuote(answer, "it subscribes to the query and convex keeps track");
    expect(match?.text).toBe("It subscribes to the query, and Convex keeps track");
  });

  test("returns the learner's wording, not the judge's", () => {
    const match = findQuote(answer, "THE PAGE DOESNT JUST ASK ONCE");
    expect(match?.text).toBe("the page doesn't just ask once");
  });

  test("rejects a paraphrase", () => {
    expect(findQuote(answer, "the page subscribes to a query on the server")).toBeNull();
  });

  test("rejects words in the wrong order", () => {
    expect(findQuote(answer, "the query subscribes to it and")).toBeNull();
  });

  test("rejects a quote too short to prove anything", () => {
    expect(findQuote(answer, "the query")).toBeNull();
  });

  test("rejects a quote with a word left out of the middle", () => {
    expect(findQuote(answer, "It subscribes to the query, and keeps track")).toBeNull();
  });

  test("handles accents and curly apostrophes", () => {
    const match = findQuote("Je crois que c’est très simple en fait", "que c'est tres simple en");
    expect(match?.text).toBe("que c’est très simple en");
  });

  test("handles Arabic text", () => {
    const match = findQuote("اللقاح يدرّب جهاز المناعة على التعرف", "يدرب جهاز المناعة على");
    expect(match?.text).toBe("يدرّب جهاز المناعة على");
  });
});

describe("findQuoteInAnswers", () => {
  const answers = ["First I said the page subscribes to things.", "Then the server pushes new results over a websocket."];

  test("reports which answer the quote came from", () => {
    expect(findQuoteInAnswers(answers, "the server pushes new results")?.turn).toBe(1);
    expect(findQuoteInAnswers(answers, "the page subscribes to things")?.turn).toBe(0);
  });

  test("will not stitch the end of one answer to the start of the next", () => {
    expect(findQuoteInAnswers(answers, "subscribes to things then the server")).toBeNull();
  });
});
