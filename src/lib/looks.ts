/**
 * The few looks Aloud has, as class names, so that things that do the same
 * job look the same on every page.
 *
 * primary    the one thing this screen is for
 * secondary  a real alternative
 * stop       ends a recording
 * link       a small action inside text
 */

/** Corners that are a little uneven, as if cut by hand. */
const cut = "rounded-[14px_18px_15px_19px]";

const press = `inline-flex items-center justify-center gap-2.5 ${cut} px-5 py-3 font-bold transition-[translate,box-shadow,background-color] duration-100 disabled:cursor-not-allowed disabled:opacity-45`;

export const looks = {
  primary: `${press} bg-ink text-paper shadow-[0_3px_0_#000] [&:not(:disabled):hover]:-translate-y-px [&:not(:disabled):hover]:shadow-[0_4px_0_#000] [&:not(:disabled):active]:translate-y-[3px] [&:not(:disabled):active]:shadow-none`,
  secondary: `${press} border-2 border-ink [&:not(:disabled):hover]:bg-paper [&:not(:disabled):active]:translate-y-px`,
  stop: `${press} border-[2.5px] border-pen bg-paper text-pen [&:not(:disabled):hover]:bg-white [&:not(:disabled):active]:translate-y-px`,
  link: "font-semibold underline decoration-pen decoration-[2.5px] underline-offset-[5px] transition-colors hover:decoration-ink disabled:cursor-not-allowed disabled:opacity-45",

  /** A page's main heading, a section's, and a small one. */
  h1: "display text-[2.5rem] leading-[0.98] sm:text-[3.4rem]",
  h2: "display text-[2rem] leading-[1.02] sm:text-[2.5rem]",
  h3: "display text-[1.4rem] leading-tight",

  /** Something went wrong, and here is what to do. */
  notice: "rounded-[10px_14px_11px_13px] border-2 border-pen bg-paper px-4 py-3",

  /** A one-line box to type in. */
  field:
    "block w-full rounded-[10px_14px_11px_13px] border-2 border-ink bg-paper px-4 py-3 font-type placeholder:text-pencil",
} as const;
