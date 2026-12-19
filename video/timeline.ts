import { demo, MARKS, provenAfter, session } from "./data";

/**
 * When everything in the reel happens.
 *
 * Times are in milliseconds. The two answers take as long as they really took
 * to say (divided by a speed-up that the screen admits to), so if the exam is
 * recorded again the video's length follows.
 */

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

/** Where the app can be tried. Shown on the last card once the site is live. */
export const LIVE_URL: string = "ardent-warbler-386.convex.site";
export const REPO_URL: string = "github.com/HamdanEsmail/aloud";

// ---------------------------------------------------------------------------
// The exam scene, the long one. Its times are counted from its own start.
// ---------------------------------------------------------------------------

function answerTimes(index: number, enter: number, speed: number, lead: number, gap: number) {
  const press = enter + lead;
  const speak = press + 400;
  const speakEnd = speak + Math.round(demo.rounds[index].durationMs / speed);
  const read = speakEnd + 500;
  const marks = speakEnd + (index === 0 ? 2100 : 1800);
  const score = marks + MARKS[index].length * gap + 200;
  return { enter, speed, press, speak, speakEnd, read, marks, gap, score };
}

const first = answerTimes(0, 0, 1.7, 4300, 950);
const swap = first.score + 3400;
const second = answerTimes(1, swap + 250, 2.4, 1700, 800);
const verdict = second.score + 900;

export const EXAM = {
  rounds: [first, second],
  /** A second screen, watching the first answer arrive. */
  phoneIn: first.speak + 3200,
  phoneOut: first.speakEnd + 200,
  /** The first page is put aside and the follow-up question arrives. */
  swap,
  verdict,
  length: verdict + 3200,
};

// ---------------------------------------------------------------------------
// The scenes, in order.
// ---------------------------------------------------------------------------

const LENGTHS = [
  ["hook", 6400],
  ["title", 4800],
  ["pick", 4800],
  ["exam", EXAM.length],
  ["trust", 13200],
  ["notes", 8600],
  ["outro", 9400],
] as const;

export type SceneId = (typeof LENGTHS)[number][0];

export const SCENES = LENGTHS.reduce<{ id: SceneId; start: number; end: number }[]>(
  (scenes, [id, length]) => {
    const start = scenes.length === 0 ? 0 : scenes[scenes.length - 1].end;
    return [...scenes, { id, start, end: start + length }];
  },
  [],
);

export const DURATION = SCENES[SCENES.length - 1].end;

function startOf(id: SceneId): number {
  return SCENES.find((scene) => scene.id === id)?.start ?? 0;
}

// ---------------------------------------------------------------------------
// The captions. Words between *stars* get a swipe of yellow highlighter.
// ---------------------------------------------------------------------------

export type CaptionLine = { from: number; to: number; text: string };

const total = session.concepts.length;
const finalScore = provenAfter(demo.rounds.length - 1);
const NUMBERS = ["None", "One", "Two", "Three", "Four", "Five", "Six"];
const scoreLine =
  finalScore === total
    ? `*${NUMBERS[total] ?? total} out of ${(NUMBERS[total] ?? String(total)).toLowerCase()}.* The slip-up still stays on the record.`
    : `*${finalScore} out of ${total}.* And it shows you what is left.`;
const examinerSeconds = (demo.rounds[0].markedAfterMs / 1000).toFixed(1);

function lines(id: SceneId, entries: [number, number, string][]): CaptionLine[] {
  const start = startOf(id);
  return entries.map(([from, to, text]) => ({ from: start + from, to: start + to, text }));
}

export const CAPTIONS: CaptionLine[] = [
  ...lines("hook", [[4300, 6250, "Reading your notes *feels* like knowing them."]]),
  ...lines("title", [[350, 4650, "*Aloud* is an oral exam for whatever you're studying."]]),
  ...lines("pick", [[300, 4650, "Bring your own notes, name a topic, or grab a *sample exam*."]]),
  ...lines("exam", [
    [450, first.press - 100, "One question. Plus the ideas a full answer covers: *names only*."],
    [first.speak + 150, EXAM.phoneIn + 100, "Say it out loud. Your words land on the page *as you speak*."],
    [EXAM.phoneIn + 250, first.speakEnd + 250, "Anyone with the link can *watch it live*, word by word."],
    [
      first.read,
      first.marks - 150,
      `The examiner reads the whole answer. This one took *${examinerSeconds} seconds*.`,
    ],
    [first.marks, first.marks + 2 * first.gap - 150, "Every tick sits on *the exact words* that earned it."],
    [first.marks + 2 * first.gap, swap - 200, "Get something wrong and it shows you *where*, and why."],
    [swap + 300, second.speak + 2600, "Then it asks about *what you missed*."],
    [second.speak + 2750, second.speakEnd + 200, "Up to three answers, two minutes each."],
    [second.marks, EXAM.length - 250, scoreLine],
  ]),
  ...lines("trust", [
    [300, 3000, "But an AI examiner can *make things up*."],
    [3150, 6700, "So every mark needs a quote, and *plain code* checks you really said it."],
    [6850, 9150, "A quote you never said? *Thrown out.*"],
    [9650, 13000, "We wrote nine answers to trick it. It marked *all nine* correctly."],
  ]),
  ...lines("notes", [
    [300, 4000, "Got your own notes? Paste them in and it *writes the exam*."],
    [4150, 8400, "Every idea has to point at *a line you wrote*. Code checks that too."],
  ]),
  ...lines("outro", [
    [300, 4350, "You keep *the receipt*: everything you said, with the marks on it."],
  ]),
];
