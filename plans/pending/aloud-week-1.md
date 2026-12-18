# Aloud: Build Break, week 1

Deadline: **Monday 21 December 2026, 11:59 AM** in UTC+4. Submit at buildbreak.sh/submit.

## What we are building

Aloud is an oral exam for anything you are learning. You pick a topic, explain it by voice or by typing, and an AI examiner checks each idea against what you said. Anyone with the link can watch it happen live. At the end you get a receipt that quotes your own words for every idea you proved.

The claim that sets it apart: a verdict only counts when the backend finds its quote, word for word, in what you said.

## Phases

### Phase 1, Friday 18 December: set up, and test the three risky parts

Verified when: each outside piece has been seen working once.

| Step | What | How we know it worked | Waits on |
| --- | --- | --- | --- |
| 1.1 | Project, Convex backend, data model, judging rules | `npm test` and `npm run lint` pass | nothing |
| 1.2 | The AI examiner answers | `npx convex run probe:examiner` returns verdicts from at least one model | `GROQ_API_KEY` set in Convex |
| 1.3 | Speech comes back as text | a spoken test recording, streamed with a real token, returns its words | `ASSEMBLYAI_API_KEY` set in Convex |
| 1.4 | The site loads from a public address | the home page and a session link both open from the hosted address | nothing |

### Phase 2, Saturday 19 December: the live session

Verified when: one person can finish a spoken exam while a second screen watches.

| Step | What | How we know it worked | Waits on |
| --- | --- | --- | --- |
| 2.1 | A typed exam, start to receipt | click through in the browser; `node --env-file=.env.local scripts/smoke.mjs` | nothing |
| 2.2 | A spoken answer with a real microphone | words appear while speaking, and the answer is judged | 1.2, 1.3 |
| 2.3 | The watch view | `scripts/smoke.mjs --live` with the link open in a browser | nothing |
| 2.4 | Tune the examiner on the three sample topics | scripted right, partial and wrong answers get the expected verdicts | 1.2 |

### Phase 3, Sunday 20 December: make it ready to submit

Verified when: a stranger can open the live address, finish an exam and share the receipt.

| Step | What | How we know it worked | Waits on |
| --- | --- | --- | --- |
| 3.1 | Daily usage limits on the public demo | a test proves the limit refuses the next session | 1.2, 1.3 |
| 3.2 | Measured accuracy against a keyword-only baseline | numbers in the README, from a script anyone can rerun | 2.4 |
| 3.3 | Paste a link to make your own topic, using Firecrawl | a pasted article produces a topic with ideas | 2.4 |
| 3.4 | Replay of a finished session | the receipt page can replay the words in time | 2.2 |
| 3.5 | Error reporting with Sentry | a forced test error shows up in Sentry | nothing |
| 3.6 | README and build log | the README names ReExplain, the closest earlier app, and says how Aloud differs | 3.2 |
| 3.7 | Go live: production deployment, public GitHub repository, demo video, submission | the checklist from the Build Break skill reports every line ready | all above |

### Phase 4, Monday 21 December, morning: fixes only

Nothing new. Submit before 11:59 AM.

### If time runs short, cut in this order

1. The examiner reading its questions aloud (not started)
2. Paste a link (3.3)
3. The replay animation (3.4)

## Decision log

| Decision | Chosen | Why |
| --- | --- | --- |
| Which app | Aloud | Chosen by the builder from several options on 18 December |
| Languages | English now, Arabic in a later week | The builder's choice |
| Budget | Free tiers only | The builder's choice |
| AI examiner | Open models on Groq's free tier, three tried in order: `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b` | Free limits are tight, so one model failing must not end a session. The order follows the live test on 18 December: the first two got a scripted answer exactly right, the third missed one verdict. A fourth model was dropped because Groq no longer offers it |
| Speech | AssemblyAI streaming, connected straight from the browser with a one-minute token | The API key never reaches the browser and audio never touches our backend |
| What is stored | Words only, never audio | Privacy, and no storage cost |
| Accounts | None. A random key kept in the browser proves who started a session | A judge can try the app in seconds. The cost: clearing browser data gives up the session |
| Addresses | One per session, used for answering, watching and the receipt | The simplest thing to share |
| Proof rule | A verdict needs a quote of at least four words, found word for word inside one answer | This is what makes the receipt worth trusting |
| Mistakes the learner rejects | The examiner must label each mistake it reports as asserted or rejected, and rejected ones are dropped in code | In the trick-answer test the smallest model blamed a learner for a myth they were correcting |
| Session length | At most three answers | Keeps AI calls per session low enough for free tiers |
| Convex region | US East | Standard price; a deployment's region cannot be changed later |
| Hosting | Convex serves the site, if step 1.4 passes | One fewer service. GitHub Pages is the fallback |
| Licence | Apache 2.0, kept from the Convex starter | The starter's own files carry it. MIT was the first idea; the builder can still choose |
| Git | Work on the `week-1` branch, commits on this PC only until the builder approves a push | Agreed on 18 December |

## Before the first push

The first commits were saved under a placeholder identity, because the builder's GitHub no-reply address was not known yet. Before anything is pushed:

1. Stamp the real name and no-reply address on every commit, keeping the dates.
2. That changes every commit's short code, so update the codes in the headings of `hackathon.md`.

## Not yet specified

- The numbers for the daily usage limits. What was measured on 18 December, from the allowance Groq reports with each reply: each of the three models allows 100 requests a day and 8,000 tokens a minute, and one judgement uses about 1,400 tokens. So one model can judge about five answers a minute, and all three together about 300 answers a day, which is about 100 full exams. The allowance refills gradually, one request every 14 minutes or so for each model. Still to decide: how that is shared out between visitors, and what the page says when it runs out.
- Whether Convex's hosting serves a session link opened directly. The component's guide says it does (an address with no file ending falls back to the app's index page). The hosted test in step 1.4 confirms it.
- The size and contents of the answer set for the accuracy measurement.
- The script for the demo video.
- Arabic support is fog for now. It is planned for a later week and gets its own research then.

## Always and never

- Always: explain each step in plain language, keep the checks green before a commit, keep `hackathon.md` current.
- Always: the builder pastes API keys into Convex. They never appear in chat or in the repository.
- Never: store audio, use a paid service, or push, publish, deploy to production or submit without the builder's go-ahead.

## Progress

| Step | Status |
| --- | --- |
| 1.1 Project, backend, rules | Done 18 December. 56 tests pass |
| 1.2 Examiner answers | Passed 18 December. `npx convex run probe:examiner`: all three models answered in the strict format on the first try, in 1.1 to 1.8 seconds each. The first two gave exactly the expected verdicts |
| 1.3 Speech to text | Passed 18 December. `scripts/speech-probe.mjs`: 62 of 62 words of the test recording came back, the first words after 1.7 seconds. A two-minute answer (`--repeat=5`) came back whole, 310 of 310 words, so an answer can outlast the one-minute token |
| 1.4 Site online | Set up 18 December with Convex's static-hosting component. The upload to a public address waits for the builder's go-ahead |
| 2.1 Typed exam | Done 18 December, a day early. With the real examiner: a three-answer exam reached 5 of 5 with exact quotes, and a planted mistake was caught and quoted |
| 2.2 Spoken answer | Works in the browser with the test recording played in place of a microphone: live words, 4 of 5 ideas proven, receipt. A refused microphone shows a clear message and offers typing. Still to do: the builder tries it with a real microphone, in Chrome or Edge, because the Claude app's built-in browser blocks microphones |
| 2.3 Watch view | Done 18 December, including verdicts and the follow-up question |
| 2.4 Tune the examiner | Done 18 December. Nine trick answers pass on all three models (`npx convex run probe:tricks`), after one fix: a myth the learner rejects is no longer held against them. A wider set of answers across all three topics belongs to step 3.2 |
| 3.1 to 3.7 | Not started |
