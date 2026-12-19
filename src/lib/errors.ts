import { ConvexError } from "convex/values";
import { report } from "./reporting";

/**
 * The backend throws a ConvexError when it has something to tell the person
 * ("That was very short…"). Anything else is a bug or a network problem, and
 * gets a general message instead of technical text. Those are also sent as
 * error reports; a ConvexError is expected, so it isn't.
 */
export function messageFrom(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (error instanceof ConvexError) {
    return typeof error.data === "string" ? error.data : fallback;
  }
  report(error, "caught");
  return fallback;
}
