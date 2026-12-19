/**
 * Numbers the server enforces and the page displays. They live in one place
 * so the two can never drift apart.
 */

/** How many answers one exam can have: the opening answer plus follow-ups. */
export const MAX_ROUNDS = 3;

/** An answer shorter than this gives the examiner nothing to check. */
export const MIN_ANSWER_WORDS = 5;

/** About three minutes of speech. */
export const MAX_ANSWER_CHARS = 3000;

/** The longest one spoken answer can run, so a forgotten microphone stops itself. */
export const MAX_SPEAKING_SECONDS = 120;

/** Word timings kept per answer, for replays. */
export const MAX_TIMED_WORDS = 600;

/** If the examiner has not replied after this long, the learner is offered a retry. */
export const JUDGE_PATIENCE_MS = 120_000;

// --- Exams made from a learner's own material -------------------------------

/** Notes shorter than this rarely hold three ideas worth examining. */
export const MIN_NOTES_CHARS = 200;

/** About 1,300 words: as much as fits in one request on the free AI tier. */
export const MAX_NOTES_CHARS = 8000;

export const MIN_TOPIC_CHARS = 3;
export const MAX_TOPIC_CHARS = 120;

/** An exam has at least this many ideas, and at most that many. */
export const MIN_IDEAS = 3;
export const MAX_IDEAS = 6;

// --- The free AI allowance --------------------------------------------------
//
// Aloud's examiner runs on a free tier that allows about 300 requests a day
// (measured on 18 December 2026). These two caps keep the whole app inside it
// and leave a little spare. When a cap is reached the learner is told when to
// come back, instead of the exam hanging.

/** Answers the examiner will mark in a day, across everyone. */
export const JUDGEMENTS_PER_DAY = 240;

/** Exams the examiner will write from notes or a topic in a day, across everyone. */
export const BUILDS_PER_DAY = 40;

/**
 * Web pages read in a day, across everyone. Firecrawl's free plan reads
 * 1,000 pages a month for the whole app, and this keeps each day inside that.
 */
export const LINKS_PER_DAY = 30;

/** How many past exams the home page lists for one browser. */
export const MAX_HISTORY = 30;
