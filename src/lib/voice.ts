/**
 * Microphone in, words out.
 *
 * The browser records the microphone, converts the sound into the format the
 * transcriber wants (see public/pcm-worklet.js) and streams it over a
 * WebSocket, which is a connection that stays open in both directions. The
 * transcriber answers on the same connection with the words so far, updating
 * them as it hears more.
 *
 * The sound goes from this browser straight to AssemblyAI. It is never sent
 * to Aloud's own backend and never saved.
 */

export type TimedWord = { text: string; start: number; end: number };
export type VoiceResult = { text: string; words: TimedWord[]; durationMs: number };

/** A problem worth showing to the person as it is. */
export class VoiceError extends Error {}

type Handlers = {
  /** Everything heard so far in this answer. Replaces the previous text. */
  onText: (text: string) => void;
  /** How loud the last tenth of a second was, from 0 to 1. */
  onLevel: (level: number) => void;
  /** The connection ended without being asked to. What was heard is kept. */
  onInterrupted: (message: string) => void;
};

type Turn = { text: string; words: TimedWord[] };

/** Five seconds of sound can wait while the connection is still opening. */
const MAX_WAITING_CHUNKS = 50;
/** Keep listening this long after "done" so the last word is not clipped. */
const TAIL_MS = 300;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isWord(value: unknown): value is TimedWord {
  if (typeof value !== "object" || value === null) return false;
  const word = value as Record<string, unknown>;
  return (
    typeof word.text === "string" && typeof word.start === "number" && typeof word.end === "number"
  );
}

function describeClose(code: number): string {
  if (code === 1008) {
    return "Voice is busy right now. Try again in a minute, or type your answer.";
  }
  if (code === 3008) return "That answer hit the time limit.";
  return "The voice connection dropped. Have another go, or type it.";
}

export class VoiceSession {
  private readonly handlers: Handlers;
  private readonly turns = new Map<number, Turn>();
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private socket: WebSocket | null = null;
  private waiting: ArrayBuffer[] = [];
  private startedAt = 0;
  private durationMs = 0;
  private ending = false;
  private afterTermination: (() => void) | null = null;

  constructor(handlers: Handlers) {
    this.handlers = handlers;
  }

  static supported(): boolean {
    return (
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof AudioWorkletNode !== "undefined" &&
      typeof WebSocket !== "undefined"
    );
  }

  /** Step 1: ask for the microphone. Throws if the person says no. */
  async openMicrophone(): Promise<void> {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.stream = stream;
    if (this.ending) return this.closeMicrophone();

    const context = new AudioContext();
    this.context = context;
    await context.audioWorklet.addModule("/pcm-worklet.js");
    if (context.state === "suspended") await context.resume();
    if (this.ending) return this.closeMicrophone();

    const source = context.createMediaStreamSource(stream);
    const capture = new AudioWorkletNode(context, "pcm-capture");
    capture.port.onmessage = (event: MessageEvent<{ pcm: ArrayBuffer; peak: number }>) => {
      this.handlers.onLevel(event.data.peak);
      this.sendAudio(event.data.pcm);
    };
    // A capture node only runs while it leads somewhere, so it is wired to
    // the speakers through a volume control set to zero.
    const silent = context.createGain();
    silent.gain.value = 0;
    source.connect(capture);
    capture.connect(silent);
    silent.connect(context.destination);
    this.startedAt = performance.now();
  }

  /** Step 2: open the connection to the transcriber. */
  connect(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      socket.binaryType = "arraybuffer";
      this.socket = socket;
      let opened = false;

      socket.onopen = () => {
        opened = true;
        for (const chunk of this.waiting) socket.send(chunk);
        this.waiting = [];
        resolve();
      };
      socket.onmessage = (event: MessageEvent<unknown>) => this.receive(event.data);
      socket.onclose = (event) => {
        this.afterTermination?.();
        if (!opened) reject(new VoiceError(describeClose(event.code)));
        else if (!this.ending) this.handlers.onInterrupted(describeClose(event.code));
      };
    });
  }

  /** Stops listening and returns everything that was heard. */
  async stop(): Promise<VoiceResult> {
    if (this.ending) return this.result();
    this.ending = true;
    await wait(TAIL_MS);
    this.durationMs = Math.round(performance.now() - this.startedAt);
    this.closeMicrophone();

    const socket = this.socket;
    if (socket && socket.readyState === WebSocket.OPEN) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 4000);
        this.afterTermination = () => {
          window.clearTimeout(timer);
          resolve();
        };
        // Asking politely makes the transcriber send its last words first.
        // It also ends the billing for this connection.
        socket.send(JSON.stringify({ type: "Terminate" }));
      });
      this.afterTermination = null;
      if (socket.readyState === WebSocket.OPEN) socket.close(1000);
    }
    return this.result();
  }

  /** Drops everything at once, for when the page is left mid-answer. */
  cancel(): void {
    this.ending = true;
    this.closeMicrophone();
    const socket = this.socket;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "Terminate" }));
      socket.close(1000);
    } else if (socket && socket.readyState === WebSocket.CONNECTING) {
      socket.close();
    }
  }

  private sendAudio(pcm: ArrayBuffer): void {
    const socket = this.socket;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(pcm);
    } else if (!socket || socket.readyState === WebSocket.CONNECTING) {
      this.waiting.push(pcm);
      if (this.waiting.length > MAX_WAITING_CHUNKS) this.waiting.shift();
    }
  }

  private receive(data: unknown): void {
    if (typeof data !== "string") return;
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(data) as Record<string, unknown>;
    } catch {
      return;
    }

    if (message.type === "Turn" && typeof message.turn_order === "number") {
      // The transcriber splits speech into "turns" at pauses. Each update
      // carries the whole turn so far, so it replaces what we had for it.
      const words: unknown[] = Array.isArray(message.words) ? message.words : [];
      this.turns.set(message.turn_order, {
        text: typeof message.transcript === "string" ? message.transcript : "",
        words: words.filter(isWord).map(({ text, start, end }) => ({ text, start, end })),
      });
      this.handlers.onText(this.text());
    } else if (message.type === "Termination") {
      this.afterTermination?.();
    } else if (message.type === "Begin") {
      const configuration = message.configuration as { model?: string } | undefined;
      console.info("Aloud: transcriber ready", configuration?.model ?? "");
    } else if (message.type === "Error") {
      console.warn("Aloud: transcriber error", message.error_code, message.error);
    }
  }

  private orderedTurns(): Turn[] {
    return [...this.turns.entries()].sort((a, b) => a[0] - b[0]).map(([, turn]) => turn);
  }

  private text(): string {
    return this.orderedTurns()
      .map((turn) => turn.text.trim())
      .filter(Boolean)
      .join(" ");
  }

  private result(): VoiceResult {
    return {
      text: this.text(),
      words: this.orderedTurns().flatMap((turn) => turn.words),
      durationMs: this.durationMs,
    };
  }

  private closeMicrophone(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    const context = this.context;
    this.context = null;
    if (context && context.state !== "closed") void context.close();
  }
}
