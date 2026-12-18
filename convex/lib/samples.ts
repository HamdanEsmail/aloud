import type { Rubric } from "./rubric";

/**
 * Sample topics with hand-written marking sheets.
 *
 * These let anyone try Aloud without pasting a link, and they use no AI to
 * set up. Each idea lists what a correct explanation says (seen only by the
 * judge) and a few signal words for the live "warming" hint.
 */

export const SAMPLE_TOPICS: Rubric[] = [
  {
    slug: "live-sync",
    title: "How Convex keeps every screen up to date",
    blurb: "Two people have the same app open. One adds something and the other sees it at once.",
    prompt:
      "Two people have the same app open. One of them adds something, and it appears on the other person's screen without a refresh. Explain how Convex makes that happen.",
    sourceUrl: "https://docs.convex.dev/understanding/",
    concepts: [
      {
        id: "subscribe",
        label: "Queries are subscriptions",
        detail:
          "The page does not fetch data once. It subscribes to a query and keeps listening, so it can be given new results later.",
        signals: ["subscribe", "subscription", "listening", "live query", "reactive", "keeps watching"],
      },
      {
        id: "tracking",
        label: "Convex tracks what each query read",
        detail:
          "The server remembers which data each query read, so it knows which queries depend on which data.",
        signals: ["tracks", "keeps track", "depends on", "dependencies", "which data", "read set", "remembers what"],
      },
      {
        id: "rerun",
        label: "A change re-runs affected queries",
        detail:
          "When a mutation changes data, the server re-runs only the queries whose results could have changed.",
        signals: ["mutation", "re-run", "rerun", "runs again", "affected", "changed data", "invalidate"],
      },
      {
        id: "push",
        label: "New results are pushed to the page",
        detail:
          "The server sends the new result to every subscribed page over an open connection (a WebSocket). The page never polls or refreshes.",
        signals: ["push", "websocket", "open connection", "sends the new", "without polling", "no polling", "no refresh"],
      },
      {
        id: "consistent",
        label: "Everyone sees a consistent picture",
        detail:
          "A mutation is a transaction: all of its writes happen or none do. Every query result a page shows comes from the same moment in the data, so the screen is never half-updated.",
        signals: ["transaction", "all or nothing", "consistent", "same moment", "snapshot", "atomic", "half updated"],
      },
    ],
    misconceptions: [
      {
        id: "polling",
        label: "Thinking the page polls on a timer",
        detail: "Believing the page asks the server for fresh data every few seconds.",
      },
      {
        id: "manual-refetch",
        label: "Thinking the developer refetches by hand",
        detail:
          "Believing the developer must write code that fetches the data again, or clears a cache, after every change.",
      },
    ],
  },
  {
    slug: "vaccines",
    title: "How a vaccine protects you",
    blurb: "Why a jab today can stop an illness you have never had.",
    prompt: "Explain how a vaccine protects you from a disease you have never had.",
    concepts: [
      {
        id: "preview",
        label: "A harmless preview of the germ",
        detail:
          "A vaccine shows the body a harmless version or piece of the germ, or instructions for making a piece, without causing the disease.",
        signals: ["harmless", "weakened", "inactivated", "piece of", "part of the", "protein", "mrna", "antigen", "dead version"],
      },
      {
        id: "response",
        label: "The immune system responds",
        detail:
          "The immune system recognises the piece as foreign and builds a defence against it, such as antibodies and trained immune cells.",
        signals: ["antibodies", "immune system", "recognises", "recognizes", "white blood cells", "fights it", "builds a defence"],
      },
      {
        id: "memory",
        label: "Memory cells remain",
        detail:
          "After the response, long-lived memory cells stay in the body and remember what the germ looks like.",
        signals: ["memory cells", "remembers", "memory", "stays in the body", "long lasting"],
      },
      {
        id: "faster",
        label: "A faster response to the real germ",
        detail:
          "If the real germ arrives later, the body responds much faster and more strongly, so you do not get ill or the illness is milder.",
        signals: ["faster", "quickly", "real germ", "real virus", "already knows", "milder", "head start", "ready for it"],
      },
      {
        id: "herd",
        label: "Protecting people around you",
        detail:
          "When enough people are immune the germ cannot spread easily, which protects people who cannot be vaccinated.",
        signals: ["herd immunity", "community", "cannot spread", "protects others", "enough people", "cannot be vaccinated"],
      },
    ],
    misconceptions: [
      {
        id: "medicine",
        label: "Treating a vaccine as a cure",
        detail:
          "Believing a vaccine is a medicine that attacks or kills the germ directly, like an antibiotic, rather than training the body.",
      },
      {
        id: "gives-disease",
        label: "Thinking a vaccine gives you the disease",
        detail: "Believing a vaccine works by giving you the full illness so you become immune.",
      },
    ],
  },
  {
    slug: "compound-interest",
    title: "Why compound interest snowballs",
    blurb: "Why savings, and debts, grow faster the longer you leave them.",
    prompt:
      "Explain why money grows faster and faster with compound interest, and what makes the biggest difference to how much it grows.",
    concepts: [
      {
        id: "interest-on-interest",
        label: "Interest earns interest",
        detail:
          "Interest is added to the balance, so the next round of interest is worked out on a larger amount: you earn interest on earlier interest.",
        signals: ["interest on interest", "added to", "balance", "larger amount", "reinvested", "on top of"],
      },
      {
        id: "exponential",
        label: "Growth speeds up",
        detail:
          "Each period's gain is larger than the last, so growth curves upward instead of rising by the same amount each time as simple interest does.",
        signals: ["exponential", "faster and faster", "curve", "snowball", "simple interest", "same amount each", "speeds up"],
      },
      {
        id: "time",
        label: "Time matters most",
        detail:
          "The longer money is left, the bigger the effect, and most of the growth arrives in the later years. Starting early beats starting with more.",
        signals: ["time", "years", "start early", "starting early", "the longer", "later years", "decades"],
      },
      {
        id: "rate",
        label: "Rate and frequency matter",
        detail:
          "A higher interest rate grows money faster, and so does adding interest more often, such as monthly instead of yearly.",
        signals: ["interest rate", "higher rate", "percent", "monthly", "more often", "how often", "frequency"],
      },
      {
        id: "debt",
        label: "It works against you with debt",
        detail:
          "The same effect makes unpaid debt such as a credit card balance grow, because interest is charged on earlier interest.",
        signals: ["debt", "credit card", "loan", "owe", "borrow", "against you"],
      },
    ],
    misconceptions: [
      {
        id: "linear",
        label: "Expecting the same gain every year",
        detail:
          "Believing compound interest adds the same amount of money each year, which describes simple interest.",
      },
      {
        id: "only-large-sums",
        label: "Thinking it only matters for large sums",
        detail: "Believing compounding makes no real difference unless you start with a lot of money.",
      },
    ],
  },
];

export function findSample(slug: string): Rubric | undefined {
  return SAMPLE_TOPICS.find((topic) => topic.slug === slug);
}
