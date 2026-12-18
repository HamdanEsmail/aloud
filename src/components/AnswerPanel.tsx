import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import {
  MAX_ANSWER_CHARS,
  MAX_SPEAKING_SECONDS,
  MIN_ANSWER_WORDS,
} from "../../convex/lib/limits";
import { messageFrom } from "../lib/errors";
import type { Session } from "../lib/types";
import { VoiceError, VoiceSession, type TimedWord } from "../lib/voice";
import { Spinner } from "./Shell";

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

  return (
    <div className="rounded-2xl border border-line bg-card p-5 sm:p-6">
      {mode === "voice" ? (
        <div>
          <div className="flex items-center gap-4">
            <MicButton
              phase={phase}
              level={level}
              disabled={!voiceReady || sending || phase === "starting" || phase === "finishing"}
              onClick={() => void (phase === "recording" ? finishSpeaking() : startSpeaking())}
            />
            <div className="min-w-0">
              <p className="font-medium">
                {phase === "idle" && !sending && "Press, then explain it in your own words"}
                {phase === "starting" && "Getting the microphone ready…"}
                {phase === "recording" && (
                  <>
                    Listening{" "}
                    <span className="font-mono text-sm tabular-nums text-soft">
                      {clock(seconds)} / {clock(MAX_SPEAKING_SECONDS)}
                    </span>
                  </>
                )}
                {(phase === "finishing" || sending) && "Handing in your answer…"}
              </p>
              <p className="text-sm text-soft">
                {phase === "recording"
                  ? "Press again when you have finished."
                  : "Talk the way you would to a friend. There is no script."}
              </p>
            </div>
          </div>
          <p
            className={`mt-5 min-h-28 font-serif text-xl leading-relaxed ${text ? "" : "text-faint"}`}
          >
            {text || "Your words will appear here as you speak."}
          </p>
        </div>
      ) : (
        <div>
          <label htmlFor="answer" className="font-medium">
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
            className="mt-2 block w-full resize-y rounded-xl border border-line bg-paper/60 p-4 font-serif text-lg leading-relaxed placeholder:text-faint"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="font-mono text-sm tabular-nums text-soft">
              {words} {words === 1 ? "word" : "words"}
            </span>
            <button
              type="button"
              onClick={() => void send(text, "typed")}
              disabled={sending || words < MIN_ANSWER_WORDS}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-medium text-paper transition hover:bg-ink/85 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {sending && <Spinner />}
              Hand in answer
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-wrong-soft px-3.5 py-2.5 text-sm text-wrong">
          {error}
        </p>
      )}

      <div className="mt-4 border-t border-line pt-3 text-sm text-soft">
        {voicePossible ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setText("");
              setError(null);
              onTypingChange(!typing);
            }}
            className="underline decoration-line underline-offset-4 hover:decoration-ink disabled:opacity-40"
          >
            {typing ? "Speak instead" : "Type instead"}
          </button>
        ) : canRecord ? (
          "Voice is not connected yet, so answers are typed for now."
        ) : (
          "This browser cannot record here, so answers are typed."
        )}
      </div>
    </div>
  );
}

function MicButton({
  phase,
  level,
  disabled,
  onClick,
}: {
  phase: Phase;
  level: number;
  disabled: boolean;
  onClick: () => void;
}) {
  const recording = phase === "recording";
  const waiting = phase === "starting" || phase === "finishing";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={recording ? "Finish speaking" : "Start speaking"}
      // While recording, a soft ring grows and shrinks with the loudness of your voice.
      style={
        recording
          ? { boxShadow: `0 0 0 ${4 + Math.min(1, level * 3) * 22}px rgb(213 56 62 / 0.16)` }
          : undefined
      }
      className={`flex size-16 shrink-0 items-center justify-center rounded-full text-white transition-[background-color,box-shadow] duration-150 disabled:cursor-wait ${
        recording ? "bg-record" : "bg-ink hover:bg-ink/85"
      }`}
    >
      {waiting ? (
        <Spinner />
      ) : recording ? (
        <span className="size-5 rounded-[5px] bg-white" />
      ) : (
        <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}
