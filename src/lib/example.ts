import type { Idea, Session } from "./types";

/**
 * The example on the home page.
 *
 * This is not a mock-up. It is the output of one real examiner run, recorded
 * with `npx convex run probe:example` on 18 December 2026 and pasted here
 * unchanged: a written answer about vaccines, the examiner's verdicts, and the
 * quotes the code found word for word in the answer. To refresh it, run the
 * command again and paste the new output. Never edit the verdicts by hand.
 */

const idea = (
  id: string,
  label: string,
  status: Idea["status"],
  quote: string | null,
  note: string | null,
): Idea => ({
  id,
  label,
  status,
  quote,
  note,
  round: quote === null ? null : 0,
  detail: null,
  source: null,
});

export const EXAMPLE = {
  recordedOn: "18 December 2026",
  model: "openai/gpt-oss-120b",
  title: "How a vaccine protects you",
  question: "Explain how a vaccine protects you from a disease you have never had.",
  answer:
    "So a vaccine shows your body a harmless piece of the germ, which means you don't actually get ill from it. Your immune system spots that piece and makes antibodies to fight it. Afterwards some memory cells stay behind, so if the real germ ever turns up your body reacts much faster and you barely notice it. I think the vaccine also kills any germs that are already in you, a bit like an antibiotic.",
  ideas: [
    idea(
      "preview",
      "A harmless preview of the germ",
      "proven",
      "So a vaccine shows your body a harmless piece of the germ, which means you don't actually get ill from it",
      "Correctly describes a harmless preview of the germ.",
    ),
    idea(
      "response",
      "The immune system responds",
      "proven",
      "Your immune system spots that piece and makes antibodies to fight it",
      "Accurately states the immune response.",
    ),
    idea(
      "memory",
      "Memory cells remain",
      "proven",
      "Afterwards some memory cells stay behind",
      "Mentions memory cells remaining after the response.",
    ),
    idea(
      "faster",
      "A faster response to the real germ",
      "proven",
      "so if the real germ ever turns up your body reacts much faster and you barely notice it",
      "Explains faster response on later exposure.",
    ),
    idea("herd", "Protecting people around you", "idle", null, null),
  ] satisfies Idea[],
  flags: [
    {
      id: "medicine",
      label: "Treating a vaccine as a cure",
      note: "Treats vaccine as a medicine that kills germs.",
      quote:
        "I think the vaccine also kills any germs that are already in you, a bit like an antibiotic",
      round: 0,
    },
  ] satisfies Session["flags"],
  nextQuestion: "How does vaccination help protect people who cannot get vaccinated?",
  /** After how many words each idea's signal words had been heard. */
  hearing: [
    { words: 10, ids: ["preview"] },
    { words: 24, ids: ["preview", "response"] },
    { words: 37, ids: ["preview", "response", "memory"] },
    { words: 44, ids: ["preview", "response", "memory", "faster"] },
  ],
};
