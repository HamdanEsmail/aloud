# Hackathon log

- **Project:** Aloud
- **Event:** Build Break
- **What it does:** An oral exam for whatever you are studying: you pick a sample, paste your notes or paste a link to a web page, explain the topic by voice or by typing, and an AI examiner marks each idea on a word-for-word quote from what you said. The receipt shows your words with the marks on them.
- **Live app:** https://ardent-warbler-386.convex.site
- **Repo:** https://github.com/HamdanEsmail/aloud
- **Frontend:** Convex static hosting
- **Convex deployment:** https://ardent-warbler-386.convex.cloud
- **Components:** @convex-dev/static-hosting, @convex-dev/rate-limiter
- **Partner stack:** convex, firecrawl, assemblyai, sentry
- **Convex features:** schema, tables, indexes, queries, mutations, actions, scheduled functions, realtime queries, registered component
- **Auth:** none
- **AI models:** openai/gpt-oss-120b, qwen/qwen3.8-27b, openai/gpt-oss-20b (on Groq, tried in that order; they mark answers and write exams from notes); assemblyai-stt-3-7-realtime-agent (speech-to-text)
- **Started:** 2026-12-18T15:08:54Z
- **Last updated:** 2026-12-19T12:20:29Z

## Partner evidence

- **Convex:** schema, queries, mutations, actions, scheduled examiner runs, live subscriptions, and two components: static hosting, and the rate limiter that caps the daily AI allowance (`convex/schema.ts`, `convex/sessions.ts`, `convex/exams.ts`, `convex/live.ts`, `convex/judge.ts`, `convex/usage.ts`, `convex/convex.config.ts`, `src/pages/SessionPage.tsx`)
- **Firecrawl:** reads a pasted web address as text, so an exam can be written from the page. A Convex action calls Firecrawl's scrape API with a key held in the backend, and only when that key is set (`convex/lib/link.ts`, `convex/exams.ts`, `convex/convex.config.ts`). Run against the live service from the dev and the production deployment (`convex/probe.ts`).
- **AssemblyAI:** streaming speech-to-text. A Convex action makes a one-minute token and the browser streams microphone audio to the realtime API (`convex/voice.ts`, `src/lib/voice.ts`, `public/pcm-worklet.js`). Run against the live service with a test recording, through the dev and the production deployment (`scripts/speech-probe.mjs`).
- **Sentry:** error reports from visitors' browsers. The page loads `@sentry/react` only when the backend holds an address to report to (`SENTRY_DSN`), and cleans every report before it is sent (`src/lib/sentry.ts`, `src/lib/reporting.ts`, `src/lib/scrub.ts`, `convex/reporting.ts`, `src/main.tsx`). Test errors sent from the dev page and from the live site were accepted by the live service.

## Log

### 2026-12-18 - 04210c8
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

### 2026-12-18 - 08ab2cd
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

### 2026-12-18 - 0d773f0
Attacked the examiner with nine trick answers and fixed what slipped
(`convex/probe.ts`). Orders to mark everything as explained, idea titles read
off the page and confident nonsense earn no credit, while a correct explanation
in everyday words is credited. One model blamed a learner for a myth they were
rejecting, so the examiner now has to say whether a mistake is asserted or
rejected, and rejected ones are dropped (`convex/lib/prompt.ts`,
`convex/lib/judging.ts`). All three models pass all nine. Each examiner run also
logs what is left of Groq's free allowance (`convex/lib/llm.ts`).

### 2026-12-18 - ef311e9
Learners can be examined on their own notes. The examiner writes the exam, and
each idea on its marking sheet must point at a passage of the notes that the
code finds there (`convex/exams.ts`, `convex/lib/builder.ts`). Each exam has its
own page and link (`src/pages/ExamPage.tsx`). The pages were rebuilt so the
examiner's marks are drawn on the learner's own words, and a receipt can be
played back (`src/components/Marked.tsx`, `src/lib/playback.ts`). Convex's rate
limiter component caps the free AI allowance at 240 marked answers and 40
written exams a day (`convex/usage.ts`). 94 tests pass. Nothing is uploaded yet.

### 2026-12-18 - 316b7c2
The pages now look like an exam paper handed back by a teacher. Answers sit on
lined paper in a typewriter face, the examiner's ticks, crosses and notes are in
red pen, and the ideas to explain are on an index card beside the page
(`src/index.css`, `src/components/Paper.tsx`, `src/components/Pen.tsx`,
`src/components/Marked.tsx`). Every line a learner reads was rewritten in a
friendlier voice, error messages included (`src/pages/Home.tsx`,
`convex/exams.ts`, `convex/sessions.ts`). Reloading in the middle of an answer no
longer leaves old words on a watcher's screen (`src/components/AnswerPanel.tsx`).
94 tests pass. Nothing is uploaded yet.

### 2026-12-18 - dea7c36
A test copy of the site is online. Convex's static-hosting component serves it
from the development backend (`convex/convex.config.ts`, the `host:dev` script
in `package.json`), and from that address the home page, a receipt link and a
typed, marked answer all worked. The code is now public on GitHub, and the
README shows the app with screenshots and a diagram of how the parts talk to
each other (`README.md`, `docs/`). The launch on a production backend is still
to come, so the live app line above stays empty until then.

### 2026-12-19 - e74f599
Measured the examiner against marks set in advance. Thirty-six answers were
written for the test, and their marks were committed before any answer was
shown to the examiner (`convex/lib/accuracySet.ts`, `convex/accuracy.ts`,
`scripts/accuracy.mjs`). On one run its ticks matched the marks on all 36: 72
given, 72 earned. The keyword matcher behind the live hints earned 51 of its 87
(`docs/accuracy/summary.md`). The answers were written by an AI as clear cases,
not collected from students, and the README says so beside the numbers.
Also new: a 91-second demo video made by code. One real spoken exam, sat with a
computer voice through AssemblyAI and the examiner on the dev deployment
(`scripts/record-demo.mjs`, `video/data/demo.json`), is replayed with the app's
own parts and photographed frame by frame (`video/`). It is not a screen
recording, and its last card says so. The README now names ReExplain, the
closest earlier app, and says how the two differ. 139 tests pass. The launch on
a production backend is still to come.

### 2026-12-19 - fd435c1
A learner can now paste a link instead of notes. A Convex action asks Firecrawl
for the page as text, and the exam is written from it under the same rule as
notes: every idea must point at a passage the code finds on the page
(`convex/lib/link.ts`, `convex/exams.ts`, `src/pages/Home.tsx`). Private and
numbered addresses are refused, menus and lists of links are left out, and
reading pages has its own cap of 30 a day (`convex/usage.ts`). Run against the
live service on the dev deployment: Wikipedia pages became exams, and one was
sat in a browser through to a marked receipt.
Page errors now go to Sentry, which is loaded only when the backend holds an
address to report to (`convex/reporting.ts`, `src/lib/reporting.ts`). Each
report is cleaned in the browser first: no clicks or console lines, nothing
that says who the visitor is, no exam link, nothing after `?` in an address,
and for a failed backend call only the function's name and request id
(`src/lib/scrub.ts`). A test error was accepted by Sentry. 200 tests pass. Not
yet tried: a person at a real microphone. The launch on a production backend is
still to come.

### 2026-12-19 - f7b139c
Aloud is live. The production backend got its functions with `convex deploy`,
and the site's files were uploaded to it with Convex's static-hosting component
(`static-hosting deploy`, `convex/convex.config.ts`). Checked at the live
address the same day: a pasted Wikipedia link became an exam and a typed answer
was marked on it, a recording played in place of a microphone came back word
for word through AssemblyAI and was marked (`scripts/speech-probe.mjs`), a
second screen watched that sitting, and a test error reached Sentry. The first
try failed: the four keys had been copied to production with a stray character
on the end, so every call that needed one failed until they were stored again.
The README now opens with a moving preview cut from the demo video, and the
video's last card shows the live address (`docs/`, `video/timeline.ts`). Not
yet tried: a person at a real microphone.
