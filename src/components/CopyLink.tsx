import { useState } from "react";
import { looks } from "../lib/looks";

/** Copies a page's address, so it can be sent to someone. */
export function CopyLink({
  label,
  path,
  look = "secondary",
}: {
  label: string;
  /** Another page of Aloud to copy the address of. Leave out for this page. */
  path?: string;
  look?: "secondary" | "link";
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const address = path ? new URL(path, window.location.origin).href : window.location.href;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Some browsers refuse to copy. Showing the address lets it be copied by hand.
      window.prompt("Copy this link", address);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-live="polite"
      className={look === "link" ? looks.link : `${looks.secondary} py-2 text-[0.95rem]`}
    >
      {copied ? "Link copied" : label}
    </button>
  );
}
