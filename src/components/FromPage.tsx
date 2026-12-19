import { hostOf } from "../../convex/lib/link";
import { looks } from "../lib/looks";

/**
 * "Written from the page “Testing effect” on en.wikipedia.org." The line an
 * exam made from a link shows, so anyone can open the page it came from.
 */
export function FromPage({
  url,
  title,
  cut,
  className = "",
}: {
  url: string;
  title: string | null;
  cut: boolean;
  className?: string;
}) {
  const host = hostOf(url) || "the web";
  // The server only saves web addresses, but a link is only drawn for one anyway.
  const safe = /^https?:\/\//i.test(url);
  return (
    <p className={className}>
      Written from {cut ? "the first part of " : ""}the page
      {title ? <> &ldquo;{title}&rdquo;</> : null} on{" "}
      {safe ? (
        <a href={url} target="_blank" rel="noopener noreferrer nofollow" className={looks.link}>
          {host}
        </a>
      ) : (
        host
      )}
      .
    </p>
  );
}
