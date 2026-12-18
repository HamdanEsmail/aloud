import { ConvexError } from "convex/values";

/**
 * The backend throws a ConvexError when it has something to tell the person
 * ("That was very short…"). Anything else is a bug or a network problem, and
 * gets a general message instead of technical text.
 */
export function messageFrom(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (error instanceof ConvexError && typeof error.data === "string") return error.data;
  return fallback;
}
