# Aloud

**Prove you understand it, out loud.**

Reading something twice feels like knowing it. Explaining it is the test. Aloud is an oral exam for anything you are learning.

1. **Pick a topic.** You see the ideas a full explanation would cover, but not the answers.
2. **Explain it,** by voice or by typing. Your words appear as you go, and anyone with the link can watch live.
3. **An AI examiner checks each idea** against what you said, then asks about what is missing. You get up to three answers.
4. **You get a receipt** that quotes your own words for every idea you proved.

## Why the receipt can be trusted

An AI that grades you can also make things up. Aloud does not take its word for it.

- The examiner must back every verdict with a quote.
- The backend then looks for that quote, word for word, in what you actually said. If it is not there, the verdict is thrown out and counted on the receipt.
- An idea that has been proven stays proven. A mistake stays on the record until you correct it.

These rules are ordinary code with tests ([convex/lib](convex/lib), [tests](tests)). They do not depend on the AI behaving.

The examiner is also tested against answers written to fool it ([convex/probe.ts](convex/probe.ts)): an order to mark everything as explained, the right terms with no explanation, the idea titles read straight off the page, confident nonsense, and an order hidden inside a real answer. None of them earns credit, while a correct explanation in everyday words does. On 18 December 2026 all three examiner models passed all nine of these.

## How it is built

| Part | What it does here |
| --- | --- |
| [Convex](https://convex.dev) | The database, the server functions and the live sync. Every screen subscribes to the session, so a spectator sees each word and each verdict as it happens, with no refresh button and no polling. |
| [AssemblyAI](https://www.assemblyai.com) | Streaming speech-to-text. The browser sends audio straight to AssemblyAI, using a one-minute token made by a Convex action. Aloud stores the words, never the audio. |
| [Groq](https://groq.com) | Runs the open models that act as the examiner. If a model is busy or fails, the next one in the list is tried. |
| React, Vite, Tailwind | The pages. |

## Status

Built for [Build Break](https://buildbreak.sh), week 1. [hackathon.md](hackathon.md) is the build log and [plans](plans) holds the plan.

As of 18 December 2026: a whole exam works end to end against the real services, typed or spoken. Live captions and verdicts reach a second screen, and the receipt is produced. Speech has been tested with a recording played in place of a microphone; it is not on a public address yet.

## Run it yourself

You need Node.js 22 or newer and a free [Convex](https://convex.dev) account.

```
npm install
npm run dev
```

The first run signs you in to Convex and creates your own backend, then opens the site. To switch on the two services, add `GROQ_API_KEY` and `ASSEMBLYAI_API_KEY` in the Convex dashboard, under Settings, then Environment Variables. Without them the app still runs: answers are typed, and the examiner says it is not connected.

Checks:

```
npm test
npm run lint
node --env-file=.env.local scripts/smoke.mjs
```

The first runs the rules and a whole exam against a fake AI reply. The second type-checks and lints. The third runs an exam against your real backend, with no browser or microphone.

Two more checks talk to the real services, once the keys are set:

```
npx convex run probe:examiner
npx convex run probe:tricks
powershell -File scripts/make-test-voice.ps1
node --env-file=.env.local scripts/speech-probe.mjs --judge
```

The first asks each examiner model the same scripted question and shows how each one did. The second plays the trick answers. The last two make a spoken test recording with the Windows voice, stream it to the transcriber the way a browser would, and hand the words to the examiner.

## Licence

Apache 2.0, the licence of the Convex starter this project began from. See [LICENSE.txt](LICENSE.txt).
