import type { ReactNode } from "react";
import { Link } from "./Link";

/** The frame every page sits in: the name at the top, the promises at the bottom. */
export function Shell({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[72rem] flex-col px-5 sm:px-8">
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line">
        <Link href="/" className="text-xl font-extrabold tracking-tight">
          Aloud
        </Link>
        {aside}
      </header>
      <main className="flex-1 pb-20">{children}</main>
      <footer className="space-y-1 border-t border-line py-6 text-sm text-soft">
        <p>
          Aloud keeps the words you say and never the sound. Anyone with an exam&rsquo;s link can
          watch it and read its receipt.
        </p>
        <p>
          Set in Atkinson Hyperlegible Next, used under the{" "}
          <a
            href="/licenses/atkinson-hyperlegible-next-OFL.txt"
            className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
          >
            Open Font License
          </a>
          .
        </p>
      </footer>
    </div>
  );
}

/** One speaker's part of the script: who is talking in the margin, their words beside it. */
export function Turn({
  who,
  sub,
  children,
}: {
  who: string;
  sub?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
      <p className="text-sm font-semibold text-soft sm:pt-1 sm:text-right">
        {who}
        {sub && <span className="font-normal sm:block"> {sub}</span>}
      </p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
