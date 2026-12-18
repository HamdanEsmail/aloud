# Hackathon log

- **Project:** Aloud
- **Event:** Build Break
- **What it does:** An oral exam for anything you are learning: you explain a topic by voice or by typing, an AI examiner checks each idea against a word-for-word quote from what you said, and you get a receipt that quotes you.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** @convex-dev/static-hosting
- **Partner stack:** convex, assemblyai
- **Convex features:** schema, tables, indexes, queries, mutations, actions, scheduled functions, realtime queries, registered component
- **Auth:** none
- **AI models:** openai/gpt-oss-120b, qwen/qwen3.8-27b, openai/gpt-oss-20b (the examiner, on Groq, tried in that order); assemblyai-stt-3-7-realtime-agent (speech-to-text)
- **Started:** 2026-12-18T15:08:54Z
- **Last updated:** 2026-12-18T16:34:51Z

## Partner evidence

- **Convex:** schema, queries, mutations, actions, scheduled examiner runs, live subscriptions and the static-hosting component (`convex/schema.ts`, `convex/sessions.ts`, `convex/live.ts`, `convex/judge.ts`, `convex/convex.config.ts`, `src/pages/SessionPage.tsx`)
- **AssemblyAI:** streaming speech-to-text. A Convex action makes a one-minute token and the browser streams microphone audio to the realtime API (`convex/voice.ts`, `src/lib/voice.ts`, `public/pcm-worklet.js`). Run against the live service with a test recording (`scripts/speech-probe.mjs`).

## Log

### 2026-12-18 - 1915900
First working version, started from Convex's React and Vite starter. You pick one
of three sample topics, answer by typing, and get a receipt. A second screen on
the same link sees the words and the "hearing this" hints as they arrive
(`src/pages/SessionPage.tsx`, `convex/live.ts`). A verdict is kept only when its
quote is found word for word in what the learner said (`convex/lib/quotes.ts`,
`convex/lib/judging.ts`, tests in `tests/`). The examiner (Groq, `convex/judge.ts`,
`convex/lib/llm.ts`) and voice input (AssemblyAI, `convex/voice.ts`,
`src/lib/voice.ts`) are written but not yet run against the live services.
The static-hosting component is registered so Convex can serve the site
(`convex/convex.config.ts`); nothing has been uploaded yet. Convex features:
schema, indexes, queries, mutations, actions, scheduled functions, realtime
queries, registered component.

### 2026-12-18 - 6d3e222
First runs against the live services, on the dev deployment. A spoken answer
works end to end, tested with a recording played in place of a microphone: the
audio streams to AssemblyAI, the words appear as they are said, and the examiner
on Groq returns verdicts whose quotes are found word for word in the transcript
(`src/lib/voice.ts`, `convex/voice.ts`, `convex/judge.ts`). A two-minute
recording came back complete (`scripts/speech-probe.mjs`), and a mistake planted
in a typed answer was caught and quoted on the receipt. Correction: the examiner
tries three models, not four, because one no longer exists on Groq
(`convex/lib/llm.ts`). A page error now shows a reload screen instead of a blank
page (`src/components/ErrorBoundary.tsx`).

### 2026-12-18 - 6bf37bd
Attacked the examiner with nine trick answers and fixed what slipped
(`convex/probe.ts`). Orders to mark everything as explained, idea titles read
off the page and confident nonsense earn no credit, while a correct explanation
in everyday words is credited. One model blamed a learner for a myth they were
rejecting, so the examiner now has to say whether a mistake is asserted or
rejected, and rejected ones are dropped (`convex/lib/prompt.ts`,
`convex/lib/judging.ts`). All three models pass all nine. Each examiner run also
logs what is left of Groq's free allowance (`convex/lib/llm.ts`).
