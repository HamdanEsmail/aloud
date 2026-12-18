import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import {
  MAX_ANSWER_CHARS,
  MAX_SPEAKING_SECONDS,
  MIN_ANSWER_WORDS,
} from "../../convex/lib/limits";
import { messageFrom } from "../lib/errors";
import { looks } from "../lib/looks";
import type { Session } from "../lib/types";
import { VoiceError, VoiceSession, type TimedWord } from "../lib/voice";
import { Mic, Spinner } from "./Icons";

/**
 * Where the learner answers, by voice or by typing.
 *
 * While they answer, the text so far is sent to the backend about twice a
 * second, so anyone watching sees the words appear as they are said.
 */

type Phase = "idle" | "starting" | "recording" | "finishing";

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function AnswerPanel({
  session,
  ownerKey,
  typing,
  onTypingChange,
}: {
  session: Session;
  ownerKey: string;
  typing: boolean;
  onTypingChange: (typing: boolean) => void;
}) {
  const health = useQuery(api.health.check);
  const submitAnswer = useMutation(api.sessions.submitAnswer);
  const pushCaption = useMutation(api.live.push);
  const mintToken = useAction(api.voice.mintToken);

  const [phase, setPhase] = useState<Phase>("idle");
  const [text, setText] = useState("");
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const voice = useRef<VoiceSession | null>(null);

  const canRecord = VoiceSession.supported();
  const voiceReady = canRecord && health?.speech === true;
  // Until the backend has said whether voice is connected, assume it is. That
  // way the panel does not open as a text box and then jump to a microphone.
  const voicePossible = canRecord && health?.speech !== false;
  const mode = voicePossible && !typing ? "voice" : "typed";
  const sessionId = session.id;

  // Live captions: remember the newest text, and send it when it has changed.
  const latest = useRef({ text: "", speaking: false });
  useEffect(() => {
    latest.current = { text, speaking: phase === "recording" };
  }, [text, phase]);

  useEffect(() => {
    let sent = { text: "", speaking: false };
    const timer = window.setInterval(() => {
      const now = latest.current;
      if (now.text === sent.text && now.speaking === sent.speaking) return;
      sent = now;
      void pushCaption({ sessionId, ownerKey, ...now }).catch(() => undefined);
    }, 450);
    return () => window.clearInterval(timer);
  }, [sessionId, ownerKey, pushCaption]);

  async function send(answer: string, via: "voice" | "typed", words?: TimedWord[], durationMs?: number) {
    setSending(true);
    setError(null);
    try {
      await submitAnswer({
        sessionId,
        ownerKey,
        text: answer.slice(0, MAX_ANSWER_CHARS),
        via,
        words,
        durationMs,
      });
    } catch (problem) {
      setError(messageFrom(problem));
    } finally {
      setSending(false);
      setPhase("idle");
    }
  }

  async function finishSpeaking(notice?: string) {
    const current = voice.current;
    if (!current) return;
    voice.current = null; // a second call now does nothing
    setPhase("finishing");
    const result = await current.stop();
    setText(result.text);
    setLevel(0);

    if (countWords(result.text) < MIN_ANSWER_WORDS) {
      setPhase("idle");
      setError(
        notice ??
          (result.text
            ? "That was very short. Say a little more so there is something to check."
            : "Aloud did not catch any words. Check your microphone and try again."),
      );
      return;
    }
    await send(result.text, "voice", result.words, result.durationMs);
  }

  // Timers and callbacks need the newest version of finishSpeaking.
  const finish = useRef(finishSpeaking);
  useEffect(() => {
    finish.current = finishSpeaking;
  });

  async function startSpeaking() {
    setError(null);
    setText("");
    setSeconds(0);
    setLevel(0);
    setPhase("starting");

    const recorder = new VoiceSession({
      onText: setText,
      onLevel: setLevel,
      onInterrupted: (message) => void finish.current(message),
    });
    voice.current = recorder;
    const giveUp = (message: string) => {
      recorder.cancel();
      if (voice.current === recorder) voice.current = null;
      setPhase("idle");
      setError(message);
    };

    try {
      await recorder.openMicrophone();
    } catch {
      giveUp(
        "Aloud could not use your microphone. Allow it in your browser, or type your answer instead.",
      );
      return;
    }
    try {
      const { url } = await mintToken({ sessionId, ownerKey });
      await recorder.connect(url);
    } catch (problem) {
      giveUp(
        problem instanceof VoiceError
          ? problem.message
          : messageFrom(problem, "Voice could not start. You can type your answer instead."),
      );
      return;
    }
    if (voice.current !== recorder) {
      recorder.cancel();
      return;
    }
    setPhase("recording");
  }

  // The clock, and the automatic stop at the time limit.
  useEffect(() => {
    if (phase !== "recording") return;
    const began = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - began) / 1000);
      setSeconds(elapsed);
      if (elapsed >= MAX_SPEAKING_SECONDS) void finish.current();
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Leaving the page mid-answer hangs up the microphone and the connection.
  useEffect(() => {
    const holder = voice;
    return () => holder.current?.cancel();
  }, []);

  const words = countWords(text);
  const busy = phase !== "idle" || sending;
  const recording = phase === "recording";
  const handingIn = phase === "finishing" || sending;

  return (
    <div>
      {mode === "voice" ? (
        <div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button
              type="button"
              onClick={() => void (recording ? finishSpeaking() : startSpeaking())}
              disabled={!voiceReady || handingIn || phase === "starting"}
              className={`${looks.primary} min-w-[12.5rem] py-3 text-lg`}
            >
              {phase === "starting" || handingIn ? (
                <Spinner />
              ) : recording ? (
                <span aria-hidden="true" className="size-3.5 rounded-[3px] bg-white" />
              ) : (
                <Mic className="size-5" />
              )}
              {phase === "starting"
                ? "Opening the microphone"
                : handingIn
                  ? "Handing in"
                  : recording
                    ? "Finish answer"
                    : "Start speaking"}
            </button>
            {recording ? (
              <p className="flex items-center gap-3 text-soft">
                <Meter level={level} />
                <span>
                  <Digits value={clock(seconds)} /> of {clock(MAX_SPEAKING_SECONDS)}
                </span>
              </p>
            ) : (
              <p className="text-[0.95rem] text-soft">
                Up to {MAX_SPEAKING_SECONDS / 60} minutes. Talk the way you would to a friend.
              </p>
            )}
          </div>
          <p className={`mt-5 min-h-32 ${looks.words} ${text ? "" : "text-soft"}`}>
            {text || "Your words appear here as you speak."}
          </p>
        </div>
      ) : (
        <div>
          <label htmlFor="answer" className="font-semibold">
            Type your explanation
          </label>
          <textarea
            id="answer"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={MAX_ANSWER_CHARS}
            rows={7}
            disabled={sending}
            placeholder="Explain it the way you would to a friend."
            className={`mt-2 resize-y text-[1.15rem] leading-[1.55] ${looks.field}`}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[0.95rem] text-soft">
              {words} {words === 1 ? "word" : "words"}
              {words < MIN_ANSWER_WORDS && `, at least ${MIN_ANSWER_WORDS} needed`}
            </span>
            <button
              type="button"
              onClick={() => void send(text, "typed")}
              disabled={sending || words < MIN_ANSWER_WORDS}
              className={looks.primary}
            >
              {sending && <Spinner />}
              Hand in answer
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className={`mt-4 ${looks.notice}`}>
          {error}
        </p>
      )}

      <p className="mt-4 text-[0.95rem] text-soft">
        {voicePossible ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setText("");
              setError(null);
              onTypingChange(!typing);
            }}
            className={looks.link}
          >
            {typing ? "Speak my answer instead" : "Type my answer instead"}
          </button>
        ) : canRecord ? (
          "Voice is not connected yet, so answers are typed for now."
        ) : (
          "This browser cannot record here, so answers are typed."
        )}
      </p>
    </div>
  );
}

/** Five bars that rise and fall with the loudness of the voice. */
function Meter({ level }: { level: number }) {
  const loudness = Math.min(1, level * 3);
  return (
    <span aria-hidden="true" className="flex h-6 items-center gap-[3px]">
      {[0.5, 0.8, 1, 0.8, 0.5].map((weight, index) => (
        <span
          key={index}
          className="h-full w-1 rounded-full bg-ink transition-transform duration-100"
          style={{ transform: `scaleY(${Math.max(0.14, loudness * weight)})` }}
        />
      ))}
    </span>
  );
}

/** Digits set at one width each, so a running clock does not wobble. */
function Digits({ value }: { value: string }) {
  return (
    <span className="font-semibold text-ink" aria-label={value}>
      {[...value].map((character, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={character === ":" ? "" : "inline-block w-[0.62em] text-center"}
        >
          {character}
        </span>
      ))}
    </span>
  );
}
