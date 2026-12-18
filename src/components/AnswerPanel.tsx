import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
import { Spinner } from "./Icons";
import { Paper } from "./Paper";

/**
 * Where the learner answers, by voice or by typing. Either way the words land
 * on the lined paper under the question.
 *
 * While they answer, the text so far is sent to the backend about twice a
 * second, so anyone watching sees the words appear as they are said.
 */

type Phase = "idle" | "starting" | "recording" | "finishing";

/** What is pencilled on the paper before any words have arrived. */
const WAITING: Record<Phase, string> = {
  idle: "your words will show up here as you talk.",
  starting: "opening the mic…",
  recording: "nothing yet. I'm listening.",
  finishing: "handing it in…",
};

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
  question,
}: {
  session: Session;
  ownerKey: string;
  typing: boolean;
  onTypingChange: (typing: boolean) => void;
  /** The question, written at the top of the paper. */
  question: ReactNode;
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
  // way the paper does not open as a text box and then jump to a microphone.
  const voicePossible = canRecord && health?.speech !== false;
  const mode = voicePossible && !typing ? "voice" : "typed";
  const sessionId = session.id;

  // Live captions: remember the newest text, and send it when it has changed.
  const latest = useRef({ text: "", speaking: false });
  useEffect(() => {
    latest.current = { text, speaking: phase === "recording" };
  }, [text, phase]);

  useEffect(() => {
    // Nothing has been sent yet, so the first tick always sends. That clears
    // away words left on the server from before the page was reloaded.
    let sent: { text: string; speaking: boolean } | null = null;
    const timer = window.setInterval(() => {
      const now = latest.current;
      if (sent && now.text === sent.text && now.speaking === sent.speaking) return;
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
            ? "That was a bit short. Give it a sentence or two."
            : "I didn't catch any words. Check your mic and have another go."),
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
      giveUp("I can't hear you. Allow the mic in your browser, or just type it.");
      return;
    }
    try {
      const { url } = await mintToken({ sessionId, ownerKey });
      await recorder.connect(url);
    } catch (problem) {
      giveUp(
        problem instanceof VoiceError
          ? problem.message
          : messageFrom(problem, "Voice wouldn't start. You can type your answer instead."),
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
      <Paper tape holes>
        {question}
        <p className="hand text-[1.4rem] text-pencil">
          {mode === "voice" ? "your answer, out loud:" : "your answer, typed:"}
        </p>
        {mode === "voice" ? (
          <p className="min-h-[calc(var(--rule)*5)]">
            {text ? (
              <>
                {text}
                {recording && <span aria-hidden="true" className="caret" />}
              </>
            ) : (
              <span className="hand text-[1.45rem] text-pencil">{WAITING[phase]}</span>
            )}
          </p>
        ) : (
          <>
            <label htmlFor="answer" className="sr-only">
              Type your answer
            </label>
            <textarea
              id="answer"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={MAX_ANSWER_CHARS}
              disabled={sending}
              placeholder="Explain it like you're telling a friend."
              className="lined"
              style={{ "--rows": 6 } as CSSProperties}
            />
          </>
        )}
      </Paper>

      {mode === "voice" ? (
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button
            type="button"
            onClick={() => void (recording ? finishSpeaking() : startSpeaking())}
            disabled={!voiceReady || handingIn || phase === "starting"}
            className={`${recording ? looks.stop : looks.primary} min-w-[12rem] text-lg`}
          >
            {phase === "starting" || handingIn ? (
              <Spinner />
            ) : (
              <span
                aria-hidden="true"
                className={`size-3 bg-pen ${recording ? "rounded-[2px]" : "rounded-full"}`}
              />
            )}
            {phase === "starting"
              ? "Opening the mic"
              : handingIn
                ? "Handing it in"
                : recording
                  ? "I'm done"
                  : "Start talking"}
          </button>
          {recording ? (
            <p className="flex items-center gap-3">
              <Meter level={level} />
              <span className="hand text-[1.9rem] leading-none text-pen">
                <Digits value={clock(seconds)} />
              </span>
              <span className="text-soft">of {clock(MAX_SPEAKING_SECONDS)}</span>
            </p>
          ) : (
            <p className="text-soft">
              Up to {MAX_SPEAKING_SECONDS / 60} minutes. Say it like you&rsquo;re telling a friend.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <span className="text-soft">
            {words} {words === 1 ? "word" : "words"}
            {words < MIN_ANSWER_WORDS && `. It needs at least ${MIN_ANSWER_WORDS}.`}
          </span>
          <button
            type="button"
            onClick={() => void send(text, "typed")}
            disabled={sending || words < MIN_ANSWER_WORDS}
            className={`${looks.primary} text-lg`}
          >
            {sending && <Spinner />}
            Hand it in
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className={`mt-4 ${looks.notice}`}>
          {error}
        </p>
      )}

      <p className="mt-4 text-soft">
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
            {typing ? "I'd rather say it out loud" : "I'd rather type it"}
          </button>
        ) : canRecord ? (
          "Voice isn't hooked up right now, so answers are typed for the moment."
        ) : (
          "This browser can't record here, so answers are typed."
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
          className="h-full w-1 rounded-full bg-pen transition-transform duration-100"
          style={{ transform: `scaleY(${Math.max(0.14, loudness * weight)})` }}
        />
      ))}
    </span>
  );
}

/** Digits set at one width each, so a running clock does not wobble. */
function Digits({ value }: { value: string }) {
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {[...value].map((character, index) => (
          <span
            key={index}
            className={character === ":" ? "" : "inline-block w-[0.5em] text-center"}
          >
            {character}
          </span>
        ))}
      </span>
    </>
  );
}
