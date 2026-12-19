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
The replay (3.4), pasting a link (3.3) and error reporting (3.5) were on this list too. The replay was finished on 18 December and the other two on 19 December, so none of them is a candidate any more.

## Next up, in order

The builder asked on 18 December for these to be lined up, to be done once the code was public. The order puts the riskiest unknown first and leaves the launch until the app has had its last changes.

| # | What | Who | What it needs | Done when | Step |
| --- | --- | --- | --- | --- | --- |
| 1 | One spoken answer with a real microphone | The builder. They passed on it on the morning of 19 December and took it back the same afternoon. The steps and the test address were given then | A person, a microphone and two minutes in Chrome or Edge, or on a phone, at the test address | Words appear while speaking and the answer is marked. Anything odd is fixed before the launch | 2.2 |
| 2 | Accuracy numbers | An Opus agent wrote the test and its answers, Claude reviewed and ran it. Done 19 December | Nothing from the builder. It used 36 of the day's free examiner requests | The README shows how often the examiner, and a plain keyword matcher, agree with marks fixed in advance, from a script anyone can rerun | 3.2 |
| 3 | Say how Aloud differs from ReExplain | Claude. Done 19 December | Nothing. Its Devpost page refused a second read (it answers automated fetches with an error), so the comparison rests on the read of 18 December and says so | A short README section names it and compares the two fairly | 3.6 |
| 4 | Paste a link instead of notes, with Firecrawl | An Opus agent wrote it, Claude directed, reviewed and tried it in a browser. Done 19 December | The builder signed up for Firecrawl's free plan and pasted `FIRECRAWL_API_KEY` into the development backend on 19 December | A pasted article address produces an exam whose ideas point at passages of that page | 3.3 |
| 5 | Error reporting with Sentry | An Opus agent wrote it, Claude directed, reviewed and tried it in a browser. Done 19 December, apart from one look by the builder | The builder signed up for Sentry's free plan and pasted `SENTRY_DSN` into the development backend on 19 December | A forced test error shows up in Sentry. Sentry accepted it. Whether it is listed on the builder's Issues page is theirs to look at | 3.5 |
| 6 | Go live | Both. Done 19 December, at the builder's go-ahead | Nothing more. The builder copied the four values to the production backend, twice (see the decision log) | The public address opens, an exam runs there, and `hackathon.md` names it. All three hold | 3.7 |
| 7 | A short demo video | Claude. Done 19 December | Nothing more from the builder. After the launch the video was made again with the live address and all four partners on its last card | A video of about a minute and a half that shows one spoken exam, the watch view, the quote check and the receipt | 3.7 |
| 8 | Post and submit | Builder | Drafts from Claude, and the video. The steps were given on 19 December | Registered on Luma, a post on X or LinkedIn that tags Convex and the partners the code uses, and the entry sent at buildbreak.sh before Monday 11:59 AM | 3.7 |

Who does what changed on 19 December. The builder said the two items marked as theirs, the microphone test and the video, would not be done by them. They asked for the sign-up steps for Firecrawl and Sentry so they could do those themself, asked for code and quick fixes to be written by Opus agents with Claude directing, and asked Claude to make the video itself. Later the same day the builder put the Firecrawl key and the Sentry address into the development backend, and said they would do the microphone test themself. Items 2, 3, 4, 5 and 7 are done. Item 1 is the builder's, and items 6 and 8 wait on it and on their go-ahead.

How the accuracy numbers will be made (item 2), unless the builder wants it done differently:

- 36 short answers, 12 for each of the three sample exams. Each is written for the test, with the right mark for every idea fixed before anything is run: explained, only named, wrong or not there. The set mixes full explanations in everyday words, answers that drop the right terms without explaining them, half-right answers, wrong ones and off-topic ones.
- Each answer goes to the examiner once, on the first model in its list, and through the keyword matcher that drives the yellow hints (`convex/lib/signals.ts`), counting a keyword hit as a tick.
- For each of the two, the README reports how many of its ticks were right and how many of the expected ticks it found.
- The README says plainly that the answers and their expected marks were written for the test, not collected from students.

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
| Git | Work on the `week-1` branch. The code went public on 18 December at github.com/HamdanEsmail/aloud, when the builder asked for the repository. GitHub's `main` branch is the one visitors see, and it is moved forward to match `week-1` whenever finished work is pushed. Each later push still waits for the builder's OK | Until then commits stayed on this PC, as agreed earlier the same day. A `main` branch is kept because tools that read a repository often assume that name |
| The look | A marked exam paper. The desk is cream, answers sit on lined paper in a typewriter face, the examiner writes in red pen, and the list of ideas is an index card beside the page. Highlighter colour carries the verdict (green is explained, yellow is only mentioned, pink is a mistake) and always comes with a symbol or a note. Four typefaces, all under the Open Font License: Fraunces for headlines, Courier Prime for the learner's words, Caveat for the red pen, Instrument Sans for the rest | This replaced the first rebuild of 18 December, a white page with one typeface, which the builder found bland and too formal. The builder was shown four mocked-up looks the same evening and picked this one. It keeps the earlier idea that the marks are the product, and gives them a setting anyone recognises at a glance |
| The voice | Friendly, with a little cheek in the fun moments such as the headline and full marks. Never cheeky when the learner gets something wrong or when something breaks | The builder's pick from three options on 18 December, after calling the first wording too formal |
| The Taste skill | Its design rules were read and followed by hand. It was not installed | The builder suggested it. Its package runs its own scripts, one of them automatically at the end of every turn, and running files from an unreviewed source was not worth it when the rules themselves could be read |
| An exam from your own material | Paste 200 to 8,000 characters of notes, or name a topic. With notes, every idea must point at a passage the code finds in them, and an exam with fewer than three such ideas is not made | Three samples do not make a tool someone returns to. The passage rule keeps the exam honest: it cannot test what the notes do not say |
| Exam addresses | Each exam has its own address, separate from the address of one sitting | So an exam can be sent to someone else to take, and a learner can see their earlier attempts |
| Daily limits | 240 marked answers and 40 written exams a day, shared by all visitors, counted by Convex's rate limiter component | Groq's free tier allows about 300 answers a day across the three models. A cap below that means a visitor is told when to come back, instead of an exam hanging on a refused request |
| The example on the home page | One real examiner run, recorded by `npx convex run probe:example`, shown unedited and labelled as an example | A made-up result on the page that asks to be trusted would undo the point of the app |
| Playback | Typed answers play at a steady pace. Spoken ones play at one and a half times the speed they were said, with silences cut to half a second. With reduced motion on, whole answers appear instead | Watching the marks land on the words is the clearest way to show what the examiner did |
| Who writes the code | From 19 December, Opus agents write code and quick fixes. Claude directs them, reviews what they write and makes every commit. The demo video is Claude's own work | The builder's instruction on 19 December |
| The demo video | Made by code in `video/`. A page replays one real spoken exam with the app's own parts, and a script photographs it thirty times a second into an MP4. Captions are drawn into the picture. The first cut has no sound | The builder asked for a video with style, animation and captions, made by Claude. A replay of recorded data shows the examiner's real marks, can be made again whenever the app changes, and needs nobody at a microphone. The cost: it is not a screen recording, so the last card says so, and `video/README.md` lists what is real and what is redrawn |
| What the video may show | Only what the recording holds, plus one made-up quote that is labelled as made up on screen. The three trick answers are copied word for word from `convex/probe.ts` | The app's whole point is that its marks can be trusted. A video that faked a mark would undo it |
| Tools for the video | `puppeteer-core` and `ffmpeg-static`, from npm, installed in `video/` only. They drive the Edge browser already on the PC | The builder said to download whatever the video needed. Keeping them in `video/` means the app itself does not depend on them |
| Accuracy test: marks before results | The 36 answers and the mark for every idea were committed (`11addcb`) before any answer was shown to the examiner | So the result cannot have shaped the marks |
| An exam from a link | A web address in the notes box is read by Firecrawl from a Convex action, turned into plain text, and then treated exactly like pasted notes: every idea must point at a passage the code finds in that text. The exam keeps the address and the page's title, not the page's text | One rule for notes and links keeps the promise the same. Calling Firecrawl from the backend keeps its key off the page |
| Which links are refused | Only `http` and `https`. No address with a name and password in it, no numbered or private hosts, no `localhost`. The part after `#` is dropped | A learner's link is fetched by someone else's server, so it must not be usable to poke at private machines, and a link should never carry a secret |
| How much of a page is used | The first 60,000 characters of what Firecrawl returns are cleaned, lines that are only a link are left out, and the first 8,000 characters of the result, cut at a paragraph break, become the notes. The exam page and the receipt say when a page was cut | The examiner's free allowance fits about that much text. Menus and language lists used up the allowance on the first live try, on a Wikipedia page |
| Daily cap on links | 30 page reads a day, shared by all visitors, counted before the fetch. A page is not read when the day's exams are already used up. A read that fails still counts | Firecrawl's free plan gives 1,000 pages a month, and 30 a day stays under it. Counting failures too is the simple choice and errs on the side of the budget |
| Where errors are reported from | The pages only, with Sentry's browser kit (`@sentry/react`). The address reports go to (the DSN) is kept in Convex as `SENTRY_DSN` and handed to the page by the query `reporting.address`. Sentry is downloaded after the page has drawn, and only when an address is set. Backend functions do not report | Sentry treats a DSN as public, so the page may hold it, and keeping it in Convex means nothing is pasted into the code. Convex's own Sentry reporting is for paid plans. Loading late keeps the first paint as fast as before: the main file grew by about 5 kB and Sentry is a separate file of 91 kB |
| What an error report may carry | The error's message, where in the code it happened, the page, and the browser's name. Taken out in the browser before sending, by tested code in `src/lib/scrub.ts`: clicks, key presses and console lines; any user, cookies and the IP address; time zone and locale; the id in an exam or sitting address; everything after `?` or `#` in an address; and, for an error from a backend call, everything but the function's name and request id. Messages are cut to 300 characters. Session replay, tracing, the feedback widget and visit counting are off | The app promises that a learner's words stay on its own backend. A sitting's link lets its holder read that sitting, and the transcriber's pass travels after the `?`. On a development backend Convex sends the full server error to the page, and a test on 19 December showed that text quoting the answer the function was given |
| Which errors are reported | Errors nobody caught, errors React meets while drawing, and unexpected failures the app turns into a general message. A message the backend wrote for the learner is not an error and is not reported | Reporting expected messages would bury the real breaks, and Sentry's free plan takes 5,000 errors a month |
| How the launch is run | Two commands: `npx convex deploy --yes` for the backend, then `npx static-hosting deploy --skip-convex` to build the site against production and upload it. `npm run deploy` does both in one go from a terminal a person is sitting at | `convex deploy` asks "push to production now?" whenever the folder is set up for the development backend, and without a person at the terminal it stops there. `--yes` answers it, and was used only after the builder's go-ahead for the launch |
| How keys are copied to production | Read each value, trim it, and pass it to `convex env set NAME value --prod` directly. Never pipe one value into `convex env set` on Windows. The dashboard works too | A miss on 19 December, Claude's: the first copy command piped each value in. PowerShell ends a piped line with two characters and Convex's tool removes one, so all four keys were stored with a carriage return on the end and every call that needed a key failed at once. Shown with a dummy value on the development backend, then fixed by the builder with the second command. What should have been done first: try the command on a dummy value |

## The first push

Done on 18 December, when the builder asked for a public repository.

1. The first 24 commits had been saved under a placeholder identity, because the builder's GitHub no-reply address was not known yet. Every one was restamped with the builder's GitHub name and no-reply address. Dates and file contents did not change: the files before and after were compared and are identical.
2. The restamp changed every commit's short code, so the codes in the headings of `hackathon.md` were updated.
3. Before anything went public, the whole history was searched for keys, tokens, email addresses and folder paths from the builder's PC. None were found.
4. The repository was created empty on GitHub with the builder's own sign-in, and the code was pushed to it.

## Not yet specified

- The daily usage limits are decided (see the decision log). What they rest on, measured on 18 December from the allowance Groq reports with each reply: each of the three models allows 100 requests a day and 8,000 tokens a minute, and one judgement uses about 1,400 tokens. So one model can judge about five answers a minute, and all three together about 300 answers a day, which is about 100 full exams. The allowance refills gradually, one request every 14 minutes or so for each model. Still open: the limits are shared by everyone, so one heavy visitor can use up the day. A fair share for each visitor needs some way to tell visitors apart, and Aloud has no accounts.
- Settled on 19 December: the wording of the ReExplain comparison (it is in the README), the answer set for the accuracy test (`convex/lib/accuracySet.ts`) and the script for the demo video (`video/timeline.ts`).
- Firecrawl's free plan, as its pricing page read on 19 December: 1,000 pages a month with no card, one credit for each page fetched, ten fetches a minute. Settled the same day: links get their own cap of 30 a day (see the decision log). Still open: Firecrawl's replies for "free pages used up", "too many requests" and a time-out have only been tried with faked replies, and a link to a PDF has not been tried at all.
- Where Sentry listens was settled on 19 December (see the decision log). Still open: whether the builder turns on "Prevent Storing of IP Addresses" in the Sentry project's own settings, as a second lock on top of what the page asks for; the three handlers for errors React meets while drawing have not been set off for real; and the address reports go to is public by design, so anyone could send junk to it and use up the month's 5,000 errors.
- Sound for the video. The first cut is silent, with every line as a caption. Open: whether to add a voice or music, and whose.
- The examiner's weak spots, once the accuracy test shows them, and whether any is worth a change to its instructions before the launch.
- Arabic support is fog for now. It is planned for a later week and gets its own research then.

## Always and never

- Always: explain each step in plain language, keep the checks green before a commit, keep `hackathon.md` current.
- Always: the builder pastes API keys into Convex. They never appear in chat or in the repository.
- Never: store audio, use a paid service, or push, publish, deploy to production or submit without the builder's go-ahead.

## Progress

| Step | Status |
| --- | --- |
| 1.1 Project, backend, rules | Done 18 December. 94 tests passed then, up from 56 at the first version. 139 passed on the morning of 19 December, with the accuracy test's scoring, and 200 by that evening, with links and error reports |
| 1.2 Examiner answers | Passed 18 December. `npx convex run probe:examiner`: all three models answered in the strict format on the first try, in 1.1 to 1.8 seconds each. The first two gave exactly the expected verdicts |
| 1.3 Speech to text | Passed 18 December. `scripts/speech-probe.mjs`: 62 of 62 words of the test recording came back, the first words after 1.7 seconds. A two-minute answer (`--repeat=5`) came back whole, 310 of 310 words, so an answer can outlast the one-minute token |
| 1.4 Site online | Passed 18 December, after the builder's go-ahead. `npm run host:dev` uploaded the built site (26 files) to the development backend through Convex's static-hosting component. Checked from the hosted address: the home page loads with all four typefaces, a session link opened directly shows its receipt, the audio worklet file is served as JavaScript, a missing file gives a 404, and a sample exam was started, answered by typing and marked. Not checked there: a real microphone. The hosted copy is a snapshot, so it changes only when it is uploaded again. It was uploaded again on 19 December, after the builder's go-ahead, with links and error reports in it (27 files). Checked from the hosted address that evening: the new files are the ones served, a pasted Wikipedia link became a five-idea exam in about three seconds, a typed answer was marked 3 of 5 with a follow-up question, and a test error was accepted by Sentry under the site's own host name. The production launch is step 3.7 |
| 2.1 Typed exam | Done 18 December, a day early. With the real examiner: a three-answer exam reached 5 of 5 with exact quotes, and a planted mistake was caught and quoted |
| 2.2 Spoken answer | Works in the browser with the test recording played in place of a microphone: live words, 4 of 5 ideas proven, receipt. A refused microphone shows a clear message and offers typing. On 19 December a whole exam of two spoken answers was sat from a script with a computer voice (`scripts/record-demo.mjs`): 2 of 5 with a planted mistake caught, then 5 of 5, each marked in about 1.1 seconds, with no quote thrown out. Still not done: a person at a real microphone. The Claude app's built-in browser blocks microphones. The builder passed on the test on the morning of 19 December and took it back that afternoon. Until they report back it stays open, and the README says so |
| 2.3 Watch view | Done 18 December, including verdicts and the follow-up question. Checked again on the rebuilt pages: a second browser with no key saw the typed words and the yellow hints as they arrived |
| 2.4 Tune the examiner | Done 18 December. Nine trick answers pass on all three models (`npx convex run probe:tricks`), after one fix: a myth the learner rejects is no longer held against them. A wider set of answers across all three topics belongs to step 3.2 |
| 3.1 Daily usage limits | Done 18 December, two days early. Two tests prove that the next exam or answer is refused once the day is used up, with a message that says when to come back (`tests/exams.test.ts`) |
| 3.2 Measured accuracy | Done 19 December. The 36 answers and their marks were committed first (`11addcb`), then run once on `openai/gpt-oss-120b`. The examiner gave 72 ticks and all 72 were earned, with none missed, so its ticks matched the marks on 36 of 36 answers. The keyword matcher gave 87 ticks, 51 earned and 36 not, and missed 21; it matched on 12 of 36. Away from the ticks the examiner differed on 7 of 180 ideas: three named ideas left blank, three wrong ones left unmarked, one absent idea marked wrong. No quote was thrown out. The run stopped once at 24 answers, when Groq's per-minute limit refused a request, and picked up from there on a second start. What the number does not show: the answers were written by an AI as clear cases, not collected from students, the same AI set the marks, and the two fallback models were not measured. The README says all of this next to the table. Results are in `docs/accuracy/` |
| 3.3 Paste a link | Done 19 December (`0b724ea`), written by an Opus agent and reviewed by Claude. A web address in the notes box becomes an exam: Firecrawl reads the page from a Convex action, and the exam is written from its text under the same passage rule as pasted notes. Tried against the real services: two Wikipedia pages became exams whose ideas were all found on the page, a dead link was reported as one, and in a browser a pasted link went through to a typed answer and a 5 of 5 receipt, with the page named and linked on the exam page and the receipt. A private address is refused in the box before anything is fetched. The notes box and the exam page were also looked at at phone width. Not tried for real: Firecrawl's replies when the free pages are used up, when it is asked too often and when it times out (faked replies only), a link to a PDF, and a page that refuses to be read. Testing used 6 of the month's 1,000 free pages, the last one from the uploaded copy |
| 3.4 Replay | Done 18 December, two days early. A receipt plays back in the browser. The code that follows the pace of a spoken answer is tested. On 19 December it drew the exam scene of the demo video from a real spoken exam, which is the first time it was watched with one. The receipt page's own playback of a spoken exam has still not been watched in a browser |
| 3.5 Sentry | Done 19 December (`fd435c1`), written by an Opus agent and reviewed by Claude, who sent it back once with three privacy changes. Tried in a browser against the real service: a test error sent with `window.__aloudTestReport()` was accepted by Sentry; an error quoting a transcriber address arrived without its pass; a report sent from a sitting's page carried `/s/[id]` in place of the link; and a backend call made to fail on purpose came back quoting the answer it had been given, while the report held only the function's name and request id. The built Sentry file was searched and holds no session replay, feedback widget or tracing. Not done: the builder looking for the test error on their Sentry Issues page, and an error thrown while React draws a page |
| 3.6 README and build log | The README was rewritten on 18 December, and filled out the same night for the public repository: three screenshots, a diagram of how the parts talk to each other, what happens step by step when you speak and when you hand in an answer, a map of the folders, and a list of what the app can't do yet. On 19 December it gained the accuracy numbers, a section that names ReExplain and compares the two, a note on the demo video, how pasting a link works, and what an error report holds and leaves out. The build log is current |
| 3.7 Go live | The public GitHub repository is done: github.com/HamdanEsmail/aloud, created and pushed on 18 December at the builder's request. The demo video was made on 19 December (see the row below). The commits made on 19 December (the accuracy test, the video, links, error reports and the documents) were pushed that evening, after the builder's go-ahead, to both `main` and `week-1`. GitHub then listed two moderate warnings about a package the lint tool uses (`minimatch`, reached through `@convex-dev/eslint-plugin`). `npm audit --omit=dev` finds nothing in what visitors are sent, so it is left for after the submission. The production deployment is done: live at ardent-warbler-386.convex.site since the afternoon of 19 December, at the builder's go-ahead. It ran as two steps, the backend and then the site's files, because the one-step command stops to ask a question that cannot be answered where Claude runs commands. The first check there failed: a pasted link was refused in 4 milliseconds, before Firecrawl was reached, because the keys had been stored with a stray character (see the decision log). After the builder stored them again, checked at the live address: a pasted link became a five-idea exam in about 3 seconds and a typed answer was marked 3 of 4 with a follow-up question; a 23-second recording played through AssemblyAI came back 62 words of 62 and was marked 4 of 5; a second screen showed that sitting; a link to a sitting opens the app when visited directly; and a test error was accepted by Sentry. Not checked there: a person at a real microphone, and many visitors at once. Still to do, both the builder's: the post and the submission |
| New: an exam from your own notes | Done 18 December. A live run wrote 5 ideas in about 3 seconds, and every passage was found in the notes. Sat in the browser through to a receipt that shows the passage for each missed idea |
| New: the marked-script look, exam pages and history | Done 18 December. Checked in the browser at desktop and phone width: home, exam page, a live exam, the watch view, the receipt and its playback, and starting an exam with the keyboard alone. The look itself was replaced the same evening (next row). The exam pages and the history stayed |
| New: the red-pen look and the friendlier wording | Done 18 December. 94 tests pass, and lint and the build are clean. Checked in the browser at desktop and phone width: the home page, an exam page, an exam in progress and a receipt. Checked at desktop width only: the home page's playback, a typed exam with the real examiner through three answers to a 5 of 5 receipt, the watch view from a second browser with no key, the receipt's playback, the topic box and both not-found pages. The home page was also checked at a wide desktop width. Not checked: a real microphone, the screen shown when the examiner cannot be reached, and reduced motion on a device with that setting on |
| New: the demo video | Done 19 December, by Claude at the builder's request. 91 seconds, 1920 by 1080, 30 pictures a second, 19 captions drawn in, no sound. `node video/render.mjs` makes it in about five minutes and also writes the captions as `.srt` and `.vtt` files. Checked: every scene as a still picture, and each change of scene as a strip of frames cut from the finished file. Not checked: the whole video watched from start to finish at full speed by a person. The full-size MP4 is not kept in the repository. Since the afternoon of 19 December two small copies are, for the README: the whole video at 1280 by 720 (3.3 MB) and a 20-second moving preview of the exam scene (2.7 MB), both in `docs/`. After the launch on 19 December the video was made again: its last card now shows the live address and names all four partners, and the small copy was cut again. A second moving picture, 13 seconds of the quote check (2.0 MB), is in `docs/` and in the README. GitHub does not play a video kept in a repository, so the README links to the file as a download |
