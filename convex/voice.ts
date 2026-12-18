import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { action, env } from "./_generated/server";
import { MAX_SPEAKING_SECONDS } from "./lib/limits";

/**
 * Speech to text, without ever giving a browser the real API key.
 *
 * The learner's browser sends microphone audio straight to AssemblyAI, which
 * sends the words back as they are spoken. To open that connection the browser
 * needs permission, so it asks this action for a temporary pass: a token that
 * must be used within a minute and can only run one short transcription. The
 * real key stays on the server. The audio itself never touches Aloud.
 */

const TOKEN_URL = "https://token.assemblyai.com/v1/token";
const STREAM_URL = "wss://streaming.assemblyai.com/v3/ws";
const SPEECH_MODEL = "assemblyai-stt-3-7-realtime-agent";
const SAMPLE_RATE = 16000;

export const mintToken = action({
  args: { sessionId: v.id("sessions"), ownerKey: v.string() },
  handler: async (ctx, args): Promise<{ url: string; sampleRate: number }> => {
    const allowed: boolean = await ctx.runQuery(internal.sessions.canSpeak, args);
    if (!allowed) throw new ConvexError("This exam isn't waiting for an answer right now.");

    const apiKey = env.ASSEMBLYAI_API_KEY;
    if (!apiKey) {
      throw new ConvexError("Voice isn't connected yet. You can type your answer instead.");
    }

    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { Authorization: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        product: "streaming",
        // How long the browser has to open the connection, not how long it lasts.
        expires_in_seconds: 60,
        // A hard stop a little past our own limit, in case a browser never hangs up.
        max_session_duration_seconds: MAX_SPEAKING_SECONDS + 30,
        // This pass is for transcription only.
        access: {
          tts: { enabled: false },
          speech_to_speech: { enabled: false },
          llm_gateway: { enabled: false },
        },
      }),
    });
    if (!response.ok) {
      console.warn("AssemblyAI token request failed with status", response.status);
      throw new ConvexError(
        response.status === 429
          ? "Voice is busy right now. Try again in a minute, or type your answer."
          : "Voice wouldn't start. You can type your answer instead.",
      );
    }
    const data = (await response.json()) as { token?: unknown };
    if (typeof data.token !== "string" || data.token.length === 0) {
      throw new ConvexError("Voice wouldn't start. You can type your answer instead.");
    }

    const params = new URLSearchParams({
      token: data.token,
      speech_model: SPEECH_MODEL,
      sample_rate: String(SAMPLE_RATE),
    });
    return { url: `${STREAM_URL}?${params.toString()}`, sampleRate: SAMPLE_RATE };
  },
});
