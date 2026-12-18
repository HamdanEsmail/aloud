/**
 * The few looks Aloud has, as class names, so that things that do the same
 * job look the same on every page.
 *
 * primary    the one thing this screen is for
 * secondary  a real alternative
 * link       a small action inside text
 */
const press =
  "inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 font-semibold transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40";

export const looks = {
  primary: `${press} bg-ink text-white hover:bg-black`,
  secondary: `${press} border border-ink/30 hover:border-ink`,
  link: "font-semibold underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink disabled:cursor-not-allowed disabled:opacity-40",

  /** A page's main heading, and a section's. */
  h1: "text-3xl leading-[1.08] font-extrabold tracking-tight sm:text-[2.6rem]",
  h2: "text-2xl leading-tight font-extrabold tracking-tight sm:text-[1.75rem]",

  /** The script: what the examiner asks, and what the learner says. */
  question: "text-[1.2rem] leading-snug font-bold sm:text-[1.35rem]",
  words: "text-[1.15rem] leading-[1.6] whitespace-pre-wrap sm:text-[1.3rem]",

  /** Something went wrong, and here is what to do. */
  notice: "rounded-md bg-wrong-mark/40 px-3.5 py-2.5 text-[0.95rem] text-wrong",

  field:
    "block w-full rounded-md border border-ink/30 bg-white p-3.5 placeholder:text-soft hover:border-ink/60 focus:border-ink focus-visible:outline-offset-0",
} as const;
