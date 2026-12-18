import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { messageFrom } from "./errors";
import { newOwnerKey, rememberOwnerKey } from "./owner";
import { navigate } from "./router";

/**
 * Starting a sitting of an exam, from any page that has a "start" button.
 * `starting` holds the exam being started, so its button can show a spinner.
 */
export function useStartExam(): {
  start: (exam: string) => Promise<void>;
  starting: string | null;
  error: string | null;
} {
  const create = useMutation(api.sessions.create);
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(exam: string) {
    setStarting(exam);
    setError(null);
    try {
      const ownerKey = newOwnerKey();
      const sessionId = await create({ exam, ownerKey });
      rememberOwnerKey(sessionId, ownerKey);
      setStarting(null);
      navigate(`/s/${sessionId}`);
    } catch (problem) {
      setError(messageFrom(problem));
      setStarting(null);
    }
  }

  return { start, starting, error };
}
