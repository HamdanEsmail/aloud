# Aloud: Build Break, week 1

Deadline: **Monday 21 December 2026, 11:59 AM** in UTC+4. Submit at buildbreak.sh/submit.

## What we are building

Aloud is an oral exam for whatever you are studying. You pick a sample or paste your own notes, explain the topic by voice or by typing, and an AI examiner marks each idea against what you said. Anyone with the link can watch it happen live. At the end you get a receipt: your own words with the examiner's marks on them.

The claim that sets it apart: a verdict only counts when the backend finds its quote, word for word, in what you said. The same rule guards an exam made from notes: an idea only goes on the marking sheet when its passage is found in the notes.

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
2. Paste a link (3.3). Pasting notes already works, so only fetching a link is left to cut
3. Error reporting with Sentry (3.5)

The replay (3.4) was third on this list. It was finished on 18 December, so it is no longer a candidate.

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
| Hosting | Convex serves the site. Step 1.4 passed on 18 December, so the GitHub Pages fallback is not needed | One fewer service |
| Licence | Apache 2.0, kept from the Convex starter | The starter's own files carry it. MIT was the first idea; the builder can still choose |
| Git | Work on the `week-1` branch, commits on this PC only until the builder approves a push | Agreed on 18 December |
| The look | A marked exam paper. The desk is cream, answers sit on lined paper in a typewriter face, the examiner writes in red pen, and the list of ideas is an index card beside the page. Highlighter colour carries the verdict (green is explained, yellow is only mentioned, pink is a mistake) and always comes with a symbol or a note. Four typefaces, all under the Open Font License: Fraunces for headlines, Courier Prime for the learner's words, Caveat for the red pen, Instrument Sans for the rest | This replaced the first rebuild of 18 December, a white page with one typeface, which the builder found bland and too formal. The builder was shown four mocked-up looks the same evening and picked this one. It keeps the earlier idea that the marks are the product, and gives them a setting anyone recognises at a glance |
| The voice | Friendly, with a little cheek in the fun moments such as the headline and full marks. Never cheeky when the learner gets something wrong or when something breaks | The builder's pick from three options on 18 December, after calling the first wording too formal |
| The Taste skill | Its design rules were read and followed by hand. It was not installed | The builder suggested it. Its package runs its own scripts, one of them automatically at the end of every turn, and running files from an unreviewed source was not worth it when the rules themselves could be read |
| An exam from your own material | Paste 200 to 8,000 characters of notes, or name a topic. With notes, every idea must point at a passage the code finds in them, and an exam with fewer than three such ideas is not made | Three samples do not make a tool someone returns to. The passage rule keeps the exam honest: it cannot test what the notes do not say |
| Exam addresses | Each exam has its own address, separate from the address of one sitting | So an exam can be sent to someone else to take, and a learner can see their earlier attempts |
| Daily limits | 240 marked answers and 40 written exams a day, shared by all visitors, counted by Convex's rate limiter component | Groq's free tier allows about 300 answers a day across the three models. A cap below that means a visitor is told when to come back, instead of an exam hanging on a refused request |
| The example on the home page | One real examiner run, recorded by `npx convex run probe:example`, shown unedited and labelled as an example | A made-up result on the page that asks to be trusted would undo the point of the app |
| Playback | Typed answers play at a steady pace. Spoken ones play at one and a half times the speed they were said, with silences cut to half a second. With reduced motion on, whole answers appear instead | Watching the marks land on the words is the clearest way to show what the examiner did |

## Before the first push

The first commits were saved under a placeholder identity, because the builder's GitHub no-reply address was not known yet. Before anything is pushed:

1. Stamp the real name and no-reply address on every commit, keeping the dates.
2. That changes every commit's short code, so update the codes in the headings of `hackathon.md`.

## Not yet specified

- The daily usage limits are decided (see the decision log). What they rest on, measured on 18 December from the allowance Groq reports with each reply: each of the three models allows 100 requests a day and 8,000 tokens a minute, and one judgement uses about 1,400 tokens. So one model can judge about five answers a minute, and all three together about 300 answers a day, which is about 100 full exams. The allowance refills gradually, one request every 14 minutes or so for each model. Still open: the limits are shared by everyone, so one heavy visitor can use up the day. A fair share for each visitor needs some way to tell visitors apart, and Aloud has no accounts.
- How to word the comparison with ReExplain. Its Devpost write-up was read on 18 December: you upload a PDF and explain it to an AI learner by voice or text, and a map of what you have mastered grows across sessions. Step 3.6 reads it once more before the README compares the two.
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
| 1.1 Project, backend, rules | Done 18 December. 94 tests pass, up from 56 at the first version |
| 1.2 Examiner answers | Passed 18 December. `npx convex run probe:examiner`: all three models answered in the strict format on the first try, in 1.1 to 1.8 seconds each. The first two gave exactly the expected verdicts |
| 1.3 Speech to text | Passed 18 December. `scripts/speech-probe.mjs`: 62 of 62 words of the test recording came back, the first words after 1.7 seconds. A two-minute answer (`--repeat=5`) came back whole, 310 of 310 words, so an answer can outlast the one-minute token |
| 1.4 Site online | Passed 18 December, after the builder's go-ahead. `npm run host:dev` uploaded the built site (26 files) to the development backend through Convex's static-hosting component. Checked from the hosted address: the home page loads with all four typefaces, a session link opened directly shows its receipt, the audio worklet file is served as JavaScript, a missing file gives a 404, and a sample exam was started, answered by typing and marked. Not checked there: a real microphone. The hosted copy is a snapshot, so it changes only when it is uploaded again. The production launch is step 3.7 |
| 2.1 Typed exam | Done 18 December, a day early. With the real examiner: a three-answer exam reached 5 of 5 with exact quotes, and a planted mistake was caught and quoted |
| 2.2 Spoken answer | Works in the browser with the test recording played in place of a microphone: live words, 4 of 5 ideas proven, receipt. A refused microphone shows a clear message and offers typing. Still to do: the builder tries it with a real microphone, in Chrome or Edge, because the Claude app's built-in browser blocks microphones |
| 2.3 Watch view | Done 18 December, including verdicts and the follow-up question. Checked again on the rebuilt pages: a second browser with no key saw the typed words and the yellow hints as they arrived |
| 2.4 Tune the examiner | Done 18 December. Nine trick answers pass on all three models (`npx convex run probe:tricks`), after one fix: a myth the learner rejects is no longer held against them. A wider set of answers across all three topics belongs to step 3.2 |
| 3.1 Daily usage limits | Done 18 December, two days early. Two tests prove that the next exam or answer is refused once the day is used up, with a message that says when to come back (`tests/exams.test.ts`) |
| 3.2 Measured accuracy | Not started |
| 3.3 Paste a link | Pasting notes or naming a topic works (see the row below). Fetching a link with Firecrawl is not started, and needs the builder's Firecrawl key |
| 3.4 Replay | Done 18 December, two days early. A receipt plays back in the browser. The code that follows the pace of a spoken answer is tested, but has not yet been watched with a real spoken exam |
| 3.5 Sentry | Not started. Needs the builder's Sentry account |
| 3.6 README and build log | The README was rewritten on 18 December and the build log is current. Naming ReExplain waits until its page has been read |
| 3.7 Go live | Not started. Waits for the builder's go-ahead, GitHub name and no-reply address |
| New: an exam from your own notes | Done 18 December. A live run wrote 5 ideas in about 3 seconds, and every passage was found in the notes. Sat in the browser through to a receipt that shows the passage for each missed idea |
| New: the marked-script look, exam pages and history | Done 18 December. Checked in the browser at desktop and phone width: home, exam page, a live exam, the watch view, the receipt and its playback, and starting an exam with the keyboard alone. The look itself was replaced the same evening (next row). The exam pages and the history stayed |
| New: the red-pen look and the friendlier wording | Done 18 December. 94 tests pass, and lint and the build are clean. Checked in the browser at desktop and phone width: the home page, an exam page, an exam in progress and a receipt. Checked at desktop width only: the home page's playback, a typed exam with the real examiner through three answers to a 5 of 5 receipt, the watch view from a second browser with no key, the receipt's playback, the topic box and both not-found pages. The home page was also checked at a wide desktop width. Not checked: a real microphone, the screen shown when the examiner cannot be reached, and reduced motion on a device with that setting on |
