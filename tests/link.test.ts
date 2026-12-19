import { afterEach, describe, expect, test, vi } from "vitest";
import { MAX_NOTES_CHARS, MIN_NOTES_CHARS } from "../convex/lib/limits";
import {
  capMarkdown,
  checkLink,
  fitPageText,
  hostOf,
  isLink,
  markdownToText,
  MAX_RAW_CHARS,
  pageProblemMessage,
  problemFromStatus,
  readPageText,
  type PageProblem,
} from "../convex/lib/link";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("menus and other lists of bare links", () => {
  test("a menu or language list disappears", () => {
    const markdown = [
      "Testing effect",
      "",
      "- [العربية](https://ar.wikipedia.org/wiki/x \"Arabic\")",
      "- [Français](https://fr.wikipedia.org/wiki/Effet_de_test)",
      "  * [Nested](https://example.org/a_(b))",
      "1. [Contents](#contents)",
      "2) [History](#history)",
      "[Edit links](https://www.wikidata.org/wiki/Special:EntityPage/Q1)",
      "",
      "The testing effect is a finding about memory.",
    ].join("\n");
    expect(markdownToText(markdown)).toBe(
      "Testing effect\n\nThe testing effect is a finding about memory.",
    );
  });

  test("a sentence with a link in it stays", () => {
    expect(
      markdownToText("Read about [retrieval practice](https://example.org/rp) before the exam."),
    ).toBe("Read about retrieval practice before the exam.");
  });

  test("a list item that is a full sentence with a link stays", () => {
    expect(
      markdownToText(
        "- Testing beats rereading, as [one study](https://example.org/s) found in 2006.\n- [Just a link](https://example.org/l)",
      ),
    ).toBe("- Testing beats rereading, as one study found in 2006.");
  });

  test("[edit] links beside headings go", () => {
    expect(markdownToText("## History [edit](https://example.org/edit?section=1)")).toBe("History");
  });
});

describe("very long pages", () => {
  test("only the first part of the raw page is cleaned, cut at a line break", () => {
    const line = "A line of the page that goes on for a while.\n";
    const page = line.repeat(Math.ceil((MAX_RAW_CHARS * 2) / line.length));
    const capped = capMarkdown(page);
    expect(capped.cut).toBe(true);
    expect(capped.markdown.length).toBeLessThanOrEqual(MAX_RAW_CHARS);
    expect(capped.markdown.endsWith("for a while.")).toBe(true);
    expect(capMarkdown("short page")).toEqual({ markdown: "short page", cut: false });
  });

  test("the exam says 'first part' when the cap is what shortened the page", async () => {
    // A little real text, then a huge tail that cleans away to nothing: after
    // cleaning the text fits one exam, but the page was still cut.
    const text = "Recalling a fact from memory makes it easier to recall later on. ".repeat(10);
    const tail = "![picture](https://example.org/p.png)\n".repeat(3000);
    const markdown = `${text}\n\n${tail}`;
    expect(markdown.length).toBeGreaterThan(MAX_RAW_CHARS);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              success: true,
              data: { markdown, metadata: { title: "Long", statusCode: 200 } },
            }),
            { status: 200 },
          ),
      ),
    );
    const read = await readPageText("https://example.org/long", "test-key");
    expect(read).toMatchObject({ ok: true, cut: true, text: text.trim() });
  });
});

/**
 * Exams made from a web page: which addresses are allowed, how the page's
 * markdown becomes plain text, and what the learner is told when it fails.
 * No network is used.
 */

describe("which addresses can be read", () => {
  test("a public web page is accepted, tidied and loses its #fragment", () => {
    expect(checkLink("  https://en.wikipedia.org/wiki/Testing_effect#History  ")).toEqual({
      ok: true,
      url: "https://en.wikipedia.org/wiki/Testing_effect",
      host: "en.wikipedia.org",
    });
    expect(checkLink("http://Example.COM/a?b=c")).toMatchObject({ ok: true, host: "example.com" });
  });

  const refusals: [string, string][] = [
    ["ftp://example.com/notes.txt", "Only web pages"],
    ["javascript:alert(1)", "Only web pages"],
    ["not a link at all", "doesn't look like a web address"],
    ["https://me:secret@example.com/page", "username or password"],
    ["https://me@example.com/page", "username or password"],
    ["http://localhost:3000/", "private computer"],
    ["http://127.0.0.1/admin", "bare IP address"],
    ["http://169.254.169.254/latest/meta-data", "bare IP address"],
    ["http://2130706433/", "bare IP address"],
    ["http://[::1]/", "bare IP address"],
    ["https://intranet/", "missing its ending"],
    ["https://printer.local/", "private computer"],
    ["https://db.internal/", "private computer"],
    ["https://app.localhost/", "private computer"],
    ["https://my-site.test/", "private computer"],
    [`https://example.com/${"a".repeat(2000)}`, "too long"],
  ];
  test.each(refusals)("%s is refused", (address, message) => {
    const result = checkLink(address);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain(message);
  });

  test("the notes box treats a lone address as a link, and anything else as notes", () => {
    expect(isLink(" https://example.com/page \n")).toBe(true);
    expect(isLink("See https://example.com/page for more")).toBe(false);
    expect(isLink("example.com")).toBe(false);
  });

  test("the host is shown without www", () => {
    expect(hostOf("https://www.bbc.co.uk/news?token=secret")).toBe("bbc.co.uk");
    expect(hostOf("nonsense")).toBe("");
  });
});

describe("turning the page into plain text", () => {
  test("markdown marks go and the words stay", () => {
    const markdown = [
      "# The testing effect",
      "",
      "![diagram](https://example.org/d.png) The **testing effect** is the finding that",
      '[retrieval practice](https://en.wikipedia.org/wiki/Retrieval_(psychology) "Retrieval") helps _long-term_ memory.[\\[1\\]](#cite_note-1)',
      "",
      "",
      "",
      "## How it works",
      "",
      "> Recalling a fact *strengthens* the memory.",
      "",
      "```",
      "recall()",
      "```",
      "",
      "| Group | Score |",
      "| --- | --- |",
      "| tested | 80 |",
      "",
      '<span class="x">Tags &amp; entities</span> and `code` too. Keep snake_case_words.',
      "---",
      "* a bullet",
    ].join("\n");

    const text = markdownToText(markdown);
    expect(text).toBe(
      [
        "The testing effect",
        "",
        "The testing effect is the finding that",
        "retrieval practice helps long-term memory.",
        "",
        "How it works",
        "",
        "Recalling a fact strengthens the memory.",
        "",
        "recall()",
        "",
        "Group Score",
        "tested 80",
        "",
        "Tags & entities and code too. Keep snake_case_words.",
        "- a bullet",
      ].join("\n"),
    );
  });
});

describe("fitting the page to one exam", () => {
  test("a page of the right size is kept whole", () => {
    const text = "word ".repeat(100).trim();
    expect(fitPageText(text)).toEqual({ ok: true, text, cut: false });
  });

  test("a long page keeps its first part, cut at a paragraph break", () => {
    const paragraph = "This sentence explains one part of the topic in plain words. "
      .repeat(10)
      .trim();
    const page = Array.from({ length: 30 }, () => paragraph).join("\n\n");
    const fitted = fitPageText(page);
    expect(fitted.ok).toBe(true);
    if (!fitted.ok) return;
    expect(fitted.cut).toBe(true);
    expect(fitted.text.length).toBeLessThanOrEqual(MAX_NOTES_CHARS);
    expect(fitted.text.endsWith("plain words.")).toBe(true);
    expect(page.startsWith(fitted.text)).toBe(true);
  });

  test("a page with too little text is refused, suggesting pasting instead", () => {
    const fitted = fitPageText("a".repeat(MIN_NOTES_CHARS - 1));
    expect(fitted.ok).toBe(false);
    if (!fitted.ok) expect(fitted.message).toContain("paste it here instead");
  });
});

describe("what the learner is told when a page can't be read", () => {
  test("each Firecrawl status means one problem", () => {
    expect(problemFromStatus(401)).toBe("bad-key");
    expect(problemFromStatus(402)).toBe("used-up");
    expect(problemFromStatus(429)).toBe("busy");
    expect(problemFromStatus(408)).toBe("slow");
    expect(problemFromStatus(400)).toBe("refused");
    expect(problemFromStatus(403)).toBe("refused");
    expect(problemFromStatus(500)).toBe("broken");
    expect(problemFromStatus(503)).toBe("broken");
  });

  test("every problem has a kind message that says what to do next", () => {
    const problems: PageProblem[] = [
      "no-key",
      "bad-key",
      "used-up",
      "busy",
      "slow",
      "broken",
      "refused",
      "page-error",
      "too-little",
    ];
    for (const problem of problems) {
      const message = pageProblemMessage(problem);
      expect(message.length).toBeGreaterThan(20);
      expect(message).toMatch(/paste/i);
    }
  });

  test("the page's own error is named", () => {
    expect(pageProblemMessage("page-error", 404)).toContain("doesn't exist");
    expect(pageProblemMessage("page-error", 403)).toContain("behind a login");
    expect(pageProblemMessage("page-error", 500)).toContain("(500)");
  });
});
