import type { ReactNode } from "react";
import { Link } from "./Link";

/** The frame every page sits in: the name at the top, the promise at the bottom. */
export function Shell({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between gap-4 py-6">
        <Link href="/" className="flex items-center gap-2.5 font-serif text-2xl tracking-tight">
          <Mark />
          Aloud
        </Link>
        {aside}
      </header>
      <main className="flex-1 pb-16">{children}</main>
      <footer className="border-t border-line py-6 text-sm leading-relaxed text-soft">
        Aloud keeps the words you say, never the audio. Anyone with a session&rsquo;s link can
        watch it and read its receipt.
      </footer>
    </div>
  );
}

export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1d1b16" />
      <rect x="7" y="13" width="3.5" height="6" rx="1.75" fill="#f7f4ec" />
      <rect x="14.25" y="8" width="3.5" height="16" rx="1.75" fill="#f7f4ec" />
      <rect x="21.5" y="11" width="3.5" height="10" rx="1.75" fill="#34c38a" />
    </svg>
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}
