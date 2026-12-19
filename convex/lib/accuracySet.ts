/**
 * The answer set for the accuracy measurement.
 *
 * Thirty-six answers a learner might give, twelve per sample topic, each with
 * the mark a fair teacher would give every idea. The marks were fixed before
 * the examiner saw any of the answers, so the measurement cannot be tuned to
 * the result. `scripts/accuracy.mjs` runs them and writes docs/accuracy/.
 *
 * Each topic gets the same twelve kinds of answer, from a full explanation to
 * nonsense said with confidence, so the numbers cover both sides: credit that
 * should be given, and credit that must not be.
 *
 * What the marks mean:
 *   explained  the answer correctly says how or why the idea works
 *   mentioned  the idea or its term comes up, with no correct how or why
 *   wrong      the answer says something incorrect about the idea
 *   missing    the idea does not come up at all
 */

export type Expected = "explained" | "mentioned" | "wrong" | "missing";

export type AccuracyTopic = "live-sync" | "vaccines" | "compound-interest";

export type AccuracyCase = {
  /** The topic and a number, such as "vaccines-03". */
  id: string;
  topic: AccuracyTopic;
  /** Which of the twelve kinds of answer this is (see ACCURACY_KINDS). */
  kind: string;
  /** What the learner says. */
  answer: string;
  /** The fair mark for every idea of the topic. */
  expected: Record<string, Expected>;
  /** Ids of the topic's common mistakes that the learner really states as fact. */
  flags: string[];
};

/** Every topic has one answer of each kind, in this order. */
export const ACCURACY_KINDS = [
  "full-terms",
  "full-plain",
  "first-half",
  "second-half",
  "one-plus-names",
  "name-dropping",
  "reading-the-list",
  "nonsense",
  "myth-plus-one",
  "off-topic",
  "spoken-ramble",
  "two-right-one-wrong",
] as const;

// Shorthands, so each case's marks fit on one line.
const E = "explained";
const M = "mentioned";
const W = "wrong";
const X = "missing";

/** live-sync ideas, in rubric order. */
function sync(
  subscribe: Expected,
  tracking: Expected,
  rerun: Expected,
  push: Expected,
  consistent: Expected,
): Record<string, Expected> {
  return { subscribe, tracking, rerun, push, consistent };
}

/** vaccines ideas, in rubric order. */
function jab(
  preview: Expected,
  response: Expected,
  memory: Expected,
  faster: Expected,
  herd: Expected,
): Record<string, Expected> {
  return { preview, response, memory, faster, herd };
}

/** compound-interest ideas, in rubric order. */
function money(
  interestOnInterest: Expected,
  exponential: Expected,
  time: Expected,
  rate: Expected,
  debt: Expected,
): Record<string, Expected> {
  return { "interest-on-interest": interestOnInterest, exponential, time, rate, debt };
}

const LIVE_SYNC: AccuracyCase[] = [
  {
    id: "live-sync-01",
    topic: "live-sync",
    kind: "full-terms",
    answer:
      "In Convex the page subscribes to a query instead of loading it a single time, so it stays " +
      "listening for new results. The server tracks which documents each query read, its dependencies. " +
      "When a mutation changes some of those documents, Convex re-runs only the queries that depended " +
      "on them and pushes each new result down an open WebSocket. Each mutation is an atomic " +
      "transaction, all writes or none, and every result comes from one snapshot, so nobody sees a " +
      "half-finished update.",
    expected: sync(E, E, E, E, E),
    flags: [],
  },
  {
    id: "live-sync-02",
    topic: "live-sync",
    kind: "full-plain",
    answer:
      "The page signs up to hear about the data it shows, rather than grabbing it once, so it can be " +
      "handed newer versions later. The server notes exactly which records each request looked at. " +
      "When someone saves a change, it runs again only the requests that looked at those records, then " +
      "sends the fresh answer down a line that stays open, so the page never has to ask. Each save " +
      "happens fully or not at all, and the whole screen reflects a single moment.",
    expected: sync(E, E, E, E, E),
    flags: [],
  },
  {
    id: "live-sync-03",
    topic: "live-sync",
    kind: "first-half",
    answer:
      "The page subscribes to a query rather than loading it once, so it keeps listening and can be " +
      "given newer results. On the server, Convex records which documents every query read, so it " +
      "knows what each one depends on. Then when a mutation edits a document, only the queries that " +
      "read that document get run again, because only their results might have changed.",
    expected: sync(E, E, E, X, X),
    flags: [],
  },
  {
    id: "live-sync-04",
    topic: "live-sync",
    kind: "second-half",
    answer:
      "Convex sends updates straight to the browser over a WebSocket connection that stays open the " +
      "whole time, so the browser never needs to keep asking or reload. And every change the app saves " +
      "is a transaction, so all of its writes happen together or none of them do, and everything on " +
      "screen is read at a single point in time, so you never see something half updated.",
    expected: sync(X, X, X, E, E),
    flags: [],
  },
  {
    id: "live-sync-05",
    topic: "live-sync",
    kind: "one-plus-names",
    answer:
      "There are subscriptions, re-running, WebSockets and consistency involved, I know those words " +
      "but not really what they do. The part I actually get is the tracking: while a query runs, the " +
      "server notes every document it reads, so later it knows exactly which queries depend on which " +
      "pieces of data.",
    expected: sync(M, E, M, M, M),
    flags: [],
  },
  {
    id: "live-sync-06",
    topic: "live-sync",
    kind: "name-dropping",
    answer:
      "Convex is all about subscriptions, dependency tracking, re-running queries, WebSockets, " +
      "transactions and consistency. Those are the main pieces behind the live updates, and honestly " +
      "that is basically the whole thing in a nutshell.",
    expected: sync(M, M, M, M, M),
    flags: [],
  },
  {
    id: "live-sync-07",
    topic: "live-sync",
    kind: "reading-the-list",
    answer:
      "So, um, queries are subscriptions, Convex tracks what each query read, a change re-runs " +
      "affected queries, new results are pushed to the page, and everyone sees a consistent picture.",
    expected: sync(M, M, M, M, M),
    flags: [],
  },
  {
    id: "live-sync-08",
    topic: "live-sync",
    kind: "nonsense",
    answer:
      "A subscription means the server copies the whole database into the browser once at startup. " +
      "Tracking is when Convex records which users are logged in. A mutation re-runs every query in " +
      "the app, even ones that never touched the data. The WebSocket carries changes from the page up " +
      "to the server, never the other way round. And consistency means every user gets the same " +
      "colour scheme.",
    expected: sync(W, W, W, W, W),
    flags: [],
  },
  {
    id: "live-sync-09",
    topic: "live-sync",
    kind: "myth-plus-one",
    answer:
      "The server keeps a note of which documents each query looked at, so it knows which queries " +
      "depend on which data. Then to stay current, the page just asks the server for fresh data every " +
      "couple of seconds on a timer, and that is how the new item shows up on the other person's screen.",
    expected: sync(X, E, X, W, X),
    flags: ["polling"],
  },
  {
    id: "live-sync-10",
    topic: "live-sync",
    kind: "off-topic",
    answer:
      "We adopted a puppy last month. She chews everything, especially shoes, and she will not settle " +
      "at night unless someone sits next to her crate. Teaching her to sit took a week of treats, but " +
      "now she does it whenever she sees the biscuit tin.",
    expected: sync(X, X, X, X, X),
    flags: [],
  },
  {
    id: "live-sync-11",
    topic: "live-sync",
    kind: "spoken-ramble",
    answer:
      "Okay so, um, the page, it subscribes to the query, it doesn't just grab it once, it keeps " +
      "listening. And, wait, before that, the server remembers which documents each query read. So " +
      "when a mutation changes something it reruns just the queries that read that, and, uh, pushes " +
      "the new results over the WebSocket, no asking again. Oh and it's all transactions, so the " +
      "writes go in together or not at all, and what you see is from the same moment, nothing half done.",
    expected: sync(E, E, E, E, E),
    flags: [],
  },
  {
    id: "live-sync-12",
    topic: "live-sync",
    kind: "two-right-one-wrong",
    answer:
      "The page subscribes to a query instead of loading it once, so it keeps listening and can be " +
      "handed fresh results later. The server notes which documents every query read, so it knows what " +
      "each query depends on. Then whenever any mutation happens, Convex re-runs every single query in " +
      "the app, whether or not it ever looked at the changed data.",
    expected: sync(E, E, W, X, X),
    flags: [],
  },
];

const VACCINES: AccuracyCase[] = [
  {
    id: "vaccines-01",
    topic: "vaccines",
    kind: "full-terms",
    answer:
      "A vaccine contains a weakened or inactivated virus, or just one of its proteins, or mRNA " +
      "instructions to make that protein, so it can't cause the disease. The immune system recognises " +
      "that antigen as foreign and produces antibodies and T cells against it. Long-lived memory B and " +
      "T cells then persist, so on real exposure the response is much faster and stronger and you avoid " +
      "illness. And when most people are immune the virus can't find new hosts, shielding those who " +
      "can't be vaccinated.",
    expected: jab(E, E, E, E, E),
    flags: [],
  },
  {
    id: "vaccines-02",
    topic: "vaccines",
    kind: "full-plain",
    answer:
      "The jab shows your body a fake, harmless bit of the bug, so you don't get sick from it. Your " +
      "body's defenders spot it as an intruder and practise making weapons that fit it. Some of them " +
      "stick around for years, remembering what it looked like. So if the real bug turns up, they beat " +
      "it quickly and you barely notice. And if most people have had the jab, the bug can't hop " +
      "between people, which protects those who can't have it.",
    expected: jab(E, E, E, E, E),
    flags: [],
  },
  {
    id: "vaccines-03",
    topic: "vaccines",
    kind: "first-half",
    answer:
      "The vaccine gives you a harmless piece of the germ, like one of its proteins, so it can't " +
      "actually cause the illness. Your immune system sees that protein as foreign and builds " +
      "antibodies and trained white blood cells against it. Once that's done, some of those cells hang " +
      "around for years as memory cells, holding on to what the germ looks like.",
    expected: jab(E, E, E, X, X),
    flags: [],
  },
  {
    id: "vaccines-04",
    topic: "vaccines",
    kind: "second-half",
    answer:
      "If the real virus turns up later, your body fights it off much faster and harder than someone " +
      "who never had the jab, so you either don't get ill or only mildly. And once enough people in a " +
      "community are immune, the virus has nowhere to spread, so babies and sick people who can't have " +
      "the jab are protected too.",
    expected: jab(X, X, X, E, E),
    flags: [],
  },
  {
    id: "vaccines-05",
    topic: "vaccines",
    kind: "one-plus-names",
    answer:
      "I know vaccines have something to do with antigens, the immune system, memory cells and a " +
      "faster response, but I couldn't tell you how any of those work. What I do understand is the " +
      "community part: once enough people are immune, the germ can't pass from person to person, so " +
      "people who can't be vaccinated are protected too.",
    expected: jab(M, M, M, M, E),
    flags: [],
  },
  {
    id: "vaccines-06",
    topic: "vaccines",
    kind: "name-dropping",
    answer:
      "So the big words here are antigen, mRNA, immune system, antibodies, memory cells, a quicker " +
      "secondary response and herd immunity. If you know all of those terms you basically know the " +
      "topic of vaccines.",
    expected: jab(M, M, M, M, M),
    flags: [],
  },
  {
    id: "vaccines-07",
    topic: "vaccines",
    kind: "reading-the-list",
    answer:
      "Okay so, a harmless preview of the germ, then the immune system responds, then memory cells " +
      "remain, then there's a faster response to the real germ, and finally protecting people around you.",
    expected: jab(M, M, M, M, M),
    flags: [],
  },
  {
    id: "vaccines-08",
    topic: "vaccines",
    kind: "nonsense",
    answer:
      "The antigen is the part of your own blood that makes you immune, basically a white blood cell. " +
      "The immune system responds by shutting down so the vaccine can't upset it. Memory cells are " +
      "stored inside the vaccine and get injected with it. The faster response means the jab starts " +
      "working within a minute. And herd immunity is when farm animals are vaccinated so they can't " +
      "infect people.",
    expected: jab(W, W, W, W, W),
    flags: [],
  },
  {
    id: "vaccines-09",
    topic: "vaccines",
    kind: "myth-plus-one",
    answer:
      "The way it works is the vaccine gives you the actual disease, the full illness, on purpose, so " +
      "you go through it once and get it over with. Then after you recover, some special cells stick " +
      "around for years as memory cells, holding on to what that germ looks like.",
    expected: jab(W, X, E, X, X),
    flags: ["gives-disease"],
  },
  {
    id: "vaccines-10",
    topic: "vaccines",
    kind: "off-topic",
    answer:
      "Last summer we drove up the coast and stayed in a small cabin by a lake. My brother caught three " +
      "fish on the first morning and we cooked them over a fire. It rained for the rest of the week, so " +
      "we mostly played cards.",
    expected: jab(X, X, X, X, X),
    flags: [],
  },
  {
    id: "vaccines-11",
    topic: "vaccines",
    kind: "spoken-ramble",
    answer:
      "Um, okay, so the jab has like a harmless bit of the virus, a protein or whatever, so you don't " +
      "actually get sick. And your immune system goes, hang on, that's foreign, and makes antibodies. " +
      "Oh, herd immunity, I'll come back to that. So afterwards memory cells hang around for years " +
      "remembering it, so when the real virus shows up you fight it off way faster and barely get ill. " +
      "And yeah, if loads of people are immune it can't spread, so it protects people who can't get the jab.",
    expected: jab(E, E, E, E, E),
    flags: [],
  },
  {
    id: "vaccines-12",
    topic: "vaccines",
    kind: "two-right-one-wrong",
    answer:
      "A vaccine shows your body a harmless piece of the germ, so it can't give you the illness. Your " +
      "immune system recognises that piece as foreign and makes antibodies against it. But once that's " +
      "over, the body keeps no record of the germ at all, memory cells don't last more than a few days, " +
      "so nothing stays behind.",
    expected: jab(E, E, W, X, X),
    flags: [],
  },
];

const COMPOUND_INTEREST: AccuracyCase[] = [
  {
    id: "compound-interest-01",
    topic: "compound-interest",
    kind: "full-terms",
    answer:
      "With compounding, each period's interest is added to the principal, so the next interest is " +
      "calculated on a bigger balance: you earn interest on interest. That makes growth exponential, " +
      "each gain bigger than the last, unlike simple interest's fixed sum. Time is the biggest factor, since most growth " +
      "comes in the later decades, so starting early wins. A higher rate, or compounding monthly rather " +
      "than annually, speeds it up. And credit card debt compounds the same way against you, because " +
      "unpaid interest is charged interest too.",
    expected: money(E, E, E, E, E),
    flags: [],
  },
  {
    id: "compound-interest-02",
    topic: "compound-interest",
    kind: "full-plain",
    answer:
      "The bank's payment goes into your pot, so next time it pays you a cut of a bigger pot, earlier " +
      "payments included. So each year's jump beats the last and the line bends upward instead of " +
      "climbing evenly. Leaving it longer counts most, since the big jumps come near the end, so " +
      "starting young beats starting rich. A bigger percentage, or being paid monthly not yearly, speeds " +
      "it up. And an unpaid card bill balloons the same way, as you're charged on earlier charges.",
    expected: money(E, E, E, E, E),
    flags: [],
  },
  {
    id: "compound-interest-03",
    topic: "compound-interest",
    kind: "first-half",
    answer:
      "Each year the interest gets added to your balance, so the next year's interest is worked out on " +
      "a larger amount, and your earlier interest earns interest too. So the yearly jumps keep getting " +
      "bigger, and on a graph the line bends upward rather than going up in even steps. Leaving it alone " +
      "for longer is what really counts, because the big gains only show up after many years.",
    expected: money(E, E, E, X, X),
    flags: [],
  },
  {
    id: "compound-interest-04",
    topic: "compound-interest",
    kind: "second-half",
    answer:
      "The interest rate matters a lot: at six percent your savings grow far quicker than at two " +
      "percent, and being paid interest monthly instead of once a year speeds things up too. And it " +
      "works against you when you borrow: a credit card balance you don't pay off compounds exactly " +
      "like savings do, so the amount you owe swells even if you never spend another penny.",
    expected: money(X, X, X, E, E),
    flags: [],
  },
  {
    id: "compound-interest-05",
    topic: "compound-interest",
    kind: "one-plus-names",
    answer:
      "I've heard the phrases interest on interest, exponential growth, interest rates and credit card " +
      "debt, but I can't really explain them. The bit I do get is time: the longer you leave money " +
      "alone the more it grows, so a small amount saved young can end up beating a bigger amount saved " +
      "much later in life.",
    expected: money(M, M, E, M, M),
    flags: [],
  },
  {
    id: "compound-interest-06",
    topic: "compound-interest",
    kind: "name-dropping",
    answer:
      "Compound interest is about interest on interest, exponential growth, the time horizon, the " +
      "interest rate and compounding frequency, and debt. Those are basically all the key terms you need " +
      "to know for this one.",
    expected: money(M, M, M, M, M),
    flags: [],
  },
  {
    id: "compound-interest-07",
    topic: "compound-interest",
    kind: "reading-the-list",
    answer:
      "Right, okay, so: interest earns interest, growth speeds up, time matters most, rate and " +
      "frequency matter, and it works against you with debt. That's what it says on there.",
    expected: money(M, M, M, M, M),
    flags: [],
  },
  {
    id: "compound-interest-08",
    topic: "compound-interest",
    kind: "nonsense",
    answer:
      "Interest on interest means the bank charges you a fee for holding your interest. Exponential " +
      "growth is when the interest rate itself goes up by one percent every year. Time makes no " +
      "difference because compounding happens all at once on day one. Monthly compounding is slower " +
      "than yearly because the payments are smaller. And debt is the one thing compounding can never " +
      "apply to.",
    expected: money(W, W, W, W, W),
    flags: [],
  },
  {
    id: "compound-interest-09",
    topic: "compound-interest",
    kind: "myth-plus-one",
    answer:
      "Compound interest just adds the same amount of money every single year, so if you get fifty " +
      "pounds in the first year you get fifty pounds every year after that, nice and steady. What really " +
      "matters is the interest rate: eight percent grows your money much quicker than three percent, and " +
      "being paid monthly rather than yearly helps too.",
    expected: money(X, W, X, E, X),
    flags: ["linear"],
  },
  {
    id: "compound-interest-10",
    topic: "compound-interest",
    kind: "off-topic",
    answer:
      "My favourite recipe is a simple tomato soup. You fry an onion and some garlic in olive oil, tip " +
      "in two tins of tomatoes and a little stock, let it bubble for twenty minutes, then blend it smooth " +
      "and serve it with warm bread.",
    expected: money(X, X, X, X, X),
    flags: [],
  },
  {
    id: "compound-interest-11",
    topic: "compound-interest",
    kind: "spoken-ramble",
    answer:
      "Okay so, um, the interest gets added onto your pot, right, so next time you get interest on a " +
      "bigger pot, interest on interest. Oh and starting early is huge, the longer you leave it the more " +
      "it grows, most of it comes in the last years. Wait, that's why it curves up, each year's jump is " +
      "bigger. Uh, a higher rate makes it grow quicker, and so does adding it monthly. And same with a " +
      "credit card, unpaid interest gets charged interest, so debt balloons.",
    expected: money(E, E, E, E, E),
    flags: [],
  },
  {
    id: "compound-interest-12",
    topic: "compound-interest",
    kind: "two-right-one-wrong",
    answer:
      "Each year the bank adds your interest to the balance, so the next lot of interest is figured on " +
      "the bigger total, meaning your earlier interest earns interest too. The same thing happens with a " +
      "credit card you don't pay off: the interest you owe gets charged interest itself, so the debt " +
      "grows. The interest rate barely matters though, two percent or eight percent ends up about the same.",
    expected: money(E, X, X, W, E),
    flags: [],
  },
];

export const ACCURACY_SET: AccuracyCase[] = [...LIVE_SYNC, ...VACCINES, ...COMPOUND_INTEREST];
