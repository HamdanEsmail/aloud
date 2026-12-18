import type { ReactNode } from "react";
import { Link } from "./Link";
import { Roughness, Underline } from "./Pen";

const FONTS = [
  { name: "Fraunces", licence: "/licenses/fraunces-OFL.txt" },
  { name: "Courier Prime", licence: "/licenses/courier-prime-OFL.txt" },
  { name: "Caveat", licence: "/licenses/caveat-OFL.txt" },
  { name: "Instrument Sans", licence: "/licenses/instrument-sans-OFL.txt" },
];

/** The frame every page sits in: the name at the top, the promises at the bottom. */
export function Shell({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[72rem] flex-col px-5 sm:px-8">
      <Roughness />
      <header className="flex shrink-0 items-center justify-between gap-4 pt-5 pb-3 sm:pt-6">
        <Link href="/" className="display relative text-[2rem] leading-none">
          Aloud
          <Underline className="absolute -bottom-2 left-0 h-3 w-full text-pen" />
        </Link>
        {aside}
      </header>
      <main className="flex-1 pb-20">{children}</main>
      <footer className="space-y-1.5 border-t-2 border-dashed border-line py-6 text-[0.95rem] text-soft">
        <p>
          Aloud keeps the words you say and never the sound of your voice. Anyone with an
          exam&rsquo;s link can watch it and read its receipt.
        </p>
        <p>
          Set in{" "}
          {FONTS.map((font, index) => (
            <span key={font.name}>
              {index > 0 && (index === FONTS.length - 1 ? " and " : ", ")}
              <a
                href={font.licence}
                className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
              >
                {font.name}
              </a>
            </span>
          ))}
          . Each name opens that typeface&rsquo;s Open Font License.
        </p>
      </footer>
    </div>
  );
}
