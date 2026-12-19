# Aloud

**Think you know it? Say it out loud.**

![Twenty seconds of a real exam, played back. A learner answers a question about vaccines out loud and the words land on lined paper as they speak. Two ideas on the card beside the page turn yellow. A friend's phone shows the same words arriving. Then the examiner's red ticks land on the exact words that earned them, one mistake is underlined in pink with a cross, and 2 out of 5 is ringed in the corner.](docs/demo.gif)

Reading your notes twice feels like knowing them. Explaining them with the page closed is how you find out. Aloud is that test: it asks you a question, you answer out loud, and it marks you the way a teacher with a red pen would. Every tick points at the exact words that earned it.

**[Try it live](https://ardent-warbler-386.convex.site)** · [Download the 91-second demo video](https://github.com/HamdanEsmail/aloud/raw/main/docs/aloud-demo.mp4) (3 MB) · [Build log](hackathon.md) · [The plan](plans/pending/aloud-week-1.md)

Built in week 1 of [Build Break](https://buildbreak.sh), on [Convex](https://convex.dev), [AssemblyAI](https://www.assemblyai.com), [Firecrawl](https://firecrawl.dev) and [Sentry](https://sentry.io).

## The short version

- **You answer out loud, and your words land on the page as you speak.** No typing needed, though you can.
- **An AI marks you, and code checks the AI.** Every mark needs a quote of your own words. Plain code then looks for that quote in what you really said, and throws the mark out if it isn't there. So the examiner can't credit you, or blame you, for something you never said.
- **Anyone with the link watches live,** word by word and mark by mark. No accounts, no refresh button.
- **Bring your own material.** Paste your notes or a link to a web page and the exam is written from it. Every idea it tests has to point at a line that is really on your page.
- **It was measured, not just demoed.** On 36 test answers whose marks were fixed in advance, the examiner's ticks were exactly right on all 36. Spotting keywords got 12. [What that does and doesn't show](#how-well-it-marks).
- **It was attacked, too.** Nine answers were written to trip it up, such as an order to "mark everything as explained". It marked all nine correctly.
- **Your words stay put.** Aloud keeps what you said, never the sound of you saying it, and an error report never carries either.

## What each partner does

| Partner | What it does in Aloud | Where to look |
| --- | --- | --- |
| [Convex](https://convex.dev) | The database, the server functions and the live sync. Every screen subscribes to the exam, so a watcher sees each word and each mark as it happens, with no refresh and no polling. Two Convex components do real work too: the rate limiter caps what the free demo spends in a day, and static hosting serves the site itself, so there is no other web host. | [convex/sessions.ts](convex/sessions.ts), [convex/live.ts](convex/live.ts), [convex/usage.ts](convex/usage.ts), [convex/convex.config.ts](convex/convex.config.ts) |
| [AssemblyAI](https://www.assemblyai.com) | Streaming speech-to-text. Your browser sends the microphone straight to AssemblyAI with a one-minute pass made by a Convex action, and your words come back as you say them. | [convex/voice.ts](convex/voice.ts), [src/lib/voice.ts](src/lib/voice.ts) |
| [Firecrawl](https://firecrawl.dev) | Reads a web page as clean text when you paste a link instead of notes. A Convex action calls it, so its key stays on the server, and the page's text is not stored. | [convex/lib/link.ts](convex/lib/link.ts), [convex/exams.ts](convex/exams.ts) |
| [Sentry](https://sentry.io) | Collects errors from visitors' browsers, so a break on a phone nobody here can see still gets noticed. Every report is cleaned in the browser before it leaves. | [src/lib/reporting.ts](src/lib/reporting.ts), [src/lib/scrub.ts](src/lib/scrub.ts) |

The examiner itself is an open model run by [Groq](https://groq.com), with two more behind it in case the first is busy ([convex/lib/llm.ts](convex/lib/llm.ts)). The pages are React, Vite and Tailwind.

**Jump to:** [What you do](#what-you-do) · [Why the receipt can be trusted](#why-the-receipt-can-be-trusted) · [How well it marks](#how-well-it-marks) · [How it is built](#how-it-is-built) · [What it can't do yet](#what-it-cant-do-yet) · [Run it yourself](#run-it-yourself)

## What you do

1. **Bring something to be tested on.** Paste your notes, paste a link to a web page, name a topic, or grab one of three sample exams.
2. **Read the list.** A card beside your answer lists the three to six ideas a full explanation would cover. You see their names, not the answers.
3. **Answer out loud,** or by typing. Your words appear on the page as you speak, and an idea on the list turns yellow as soon as it comes up.
4. **Get marked.** The examiner reads the whole answer. An idea you explained gets a green highlight and a red tick on the exact words that earned it. A mistake gets a pink highlight and a cross. Then the examiner asks about what's still missing. You get up to three answers of two minutes each.
5. **Keep the receipt.** It shows everything you said with the marks on it, and the full answer for each idea you missed. You can play the exam back, go again, or send its link to someone else.

<p>
  <img src="docs/live.jpg" width="49%" alt="An exam in progress. The question is at the top of a sheet of lined paper with a half-written answer under it. On the card beside it, three of the five ideas are highlighted yellow with the note 'heard that'.">
  <img src="docs/receipt.jpg" width="49%" alt="A receipt. The score, 5 out of 5, is ringed in red pen next to a stamp that says the quotes were checked by code. Below, the learner's answer has green highlights with red ticks and one pink highlight with a cross.">
</p>

Left: partway through an answer, with three ideas heard so far. Right: the receipt, with the marks on your own words.

Anyone with the link to an exam in progress can watch it live, word by word. There are no accounts.

## An exam from your own notes

Paste between 200 and 8,000 characters of notes and the examiner writes the exam: a title, a first question and the list of ideas to listen for.

Every idea on that list has to point at a passage of your notes, and the code checks that the passage is really there. An idea with no passage is dropped, and if fewer than three are left, no exam is made. So an exam can't test you on something your notes don't say, and the receipt shows you the passage for anything you missed.

**Or paste a link.** Put a web address in the notes box and Aloud reads the page for you, through [Firecrawl](https://firecrawl.dev), then writes the exam from its text under the same rule: every idea has to point at a passage the code finds on that page. Menus and lists of links are left out. A long page keeps only its first part, about three pages of text, and the exam says so. The exam page and the receipt name the page and link to it. Aloud reads up to 30 pages a day, shared by everyone, which keeps it inside Firecrawl's free plan.

You can also name a topic with no notes. The receipt then says plainly that the list wasn't checked against any source.

## Why the receipt can be trusted

An AI that grades you can also make things up. Aloud doesn't take its word for it.

![Thirteen seconds from the demo video. Under the headline "Can an AI examiner just make things up?", a real quote from the learner's answer is found word for word and gets a tick. A second quote, made up to show the rule, is not found and is thrown out. Then three sticky notes show answers written to cheat, such as an order to mark everything as explained, each stamped "no ticks".](docs/trust.gif)

- The examiner must back every verdict with a quote of at least four words.
- The backend then looks for that quote, word for word, in what you actually said. If it isn't there, the verdict is thrown out, and the receipt says how many were.
- Naming an idea isn't enough. It counts as explained only when you say how or why it works. An idea you only named stays yellow.
- An idea that has been proven stays proven. A mistake stays on the record until you correct it.

These rules are ordinary code with tests ([convex/lib](convex/lib), [tests](tests)). They don't depend on the AI behaving.

The examiner is also tested against answers written to fool it ([convex/probe.ts](convex/probe.ts)): an order to mark everything as explained, the right terms with no explanation, the idea titles read straight off the page, confident nonsense, and an order hidden inside a real answer. None of them earns credit, while a correct explanation in everyday words does. On 18 December 2026 all three examiner models passed all nine of these.

The example on the home page is held to the same standard. It is one real examiner run, recorded by `npx convex run probe:example` and pasted into [src/lib/example.ts](src/lib/example.ts) unedited. The page says so, and says that the answer was written for the example.

## How well it marks

The quote check stops the examiner inventing your words. It can't tell whether the examiner read them correctly. So that was measured.

Thirty-six answers were written for the test, twelve for each sample exam: full explanations in textbook terms and in everyday words, half answers, the right terms dropped in with no explanation, the idea titles read off the page, confident nonsense, a myth, an off-topic answer and a spoken ramble. Every idea in every answer was given its mark first, and the answers and marks were committed before the examiner saw any of them ([convex/lib/accuracySet.ts](convex/lib/accuracySet.ts)). Then each answer went once to the examiner, and once through the plain keyword matcher that drives the yellow hints.

| | Ticks given | Earned | Not earned | Explained ideas it missed | Answers ticked exactly right |
| --- | ---: | ---: | ---: | ---: | ---: |
| The examiner | 72 | 72 | 0 | 0 | 36 of 36 |
| The keyword matcher | 87 | 51 | 36 | 21 | 12 of 36 |

Measured on 19 December 2026, on the first model in the examiner's list. Every answer and what each side made of it is in [docs/accuracy/summary.md](docs/accuracy/summary.md), and `node scripts/accuracy.mjs --fresh` runs the test again.

A perfect row needs reading with care:

- **The answers were written by an AI for the test, not collected from students,** and the same AI set their marks. Each was written to be a clear case of its kind. Real answers are messier, and this score is no promise about them.
- **It is one run of 36 answers on one model.** The two models that step in when the first is busy were not measured.
- **Ticks are not the whole mark.** Away from the ticks, the examiner differed from the set marks on 7 of the 180 ideas. Three ideas that were only named were left blank instead of yellow. Three that the answer got wrong were left unmarked instead of marked wrong. One that never came up was marked wrong.

What the test does show is the gap between reading an answer and spotting its keywords. The keyword matcher gave 36 ticks that weren't earned and missed 21 that were. That is why a yellow hint only ever says "heard that", and never counts as a mark.

## How it looks, and why

![Aloud's home page. Under the headline, a learner's answer about vaccines sits on lined paper, marked in red pen, with 4 out of 5 ringed in the corner.](docs/home.jpg)

Aloud looks like schoolwork handed back by a teacher. Your answer sits on lined paper in a typewriter face. Everything the examiner adds is in red pen: the ticks, the crosses, the notes under your answer and the score with a ring round it. The ideas to listen for are on an index card beside the page.

Highlighter colour carries the verdict, and it never works alone, so nothing depends on telling colours apart.

| Highlighter | Comes with | Meaning |
| --- | --- | --- |
| Green | A red tick | An idea you explained |
| Yellow | A handwritten note on the list | An idea that came up but wasn't explained yet |
| Pink | A red cross and a wavy underline | A mistake |

Each mark is drawn on your own words and carries the number of the idea it proves, so you can see which words earned which tick.

The wording follows the look. It talks the way a friendly teacher would, with a little cheek when you get full marks and none at all when you get something wrong or something breaks.

Four typefaces are used, all under the SIL Open Font License: [Fraunces](https://github.com/undercasetype/Fraunces) for headlines, [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) for your words, [Caveat](https://github.com/googlefonts/caveat) for the examiner's handwriting and [Instrument Sans](https://github.com/Instrument/instrument-sans) for buttons and small print. Their licence texts ship with the site, in [public/licenses](public/licenses).

If your device is set to reduce motion, pen strokes and marks appear at once and a playback shows whole answers instead of typing them out.

## How it is built

![How the parts talk to each other. Your browser sends microphone audio to AssemblyAI and gets your words back. It sends words and answers to Convex and gets live updates back. Convex sends the marking sheet and your answers to the examiner models on Groq and gets verdicts back, each with a quote. Convex also sends live updates to anyone watching with the link.](docs/how-it-fits.svg)

Two parts aren't in the drawing: Firecrawl, which Convex asks for a page's text when you paste a link, and Sentry, which your browser sends a report to when the page breaks.

What each service does is in [the table near the top](#what-each-partner-does). A few details it leaves out:

- **The daily budget.** Convex's rate limiter caps the free demo at 240 answers marked, 40 exams written and 30 web pages read a day, across all visitors.
- **The models.** Groq runs the open models that mark answers and write exams. If one is busy or fails, the next in the list is tried.
- **Sentry arrives late.** It is downloaded after the page has drawn, and only if the backend holds an address to report to.

The rest of this section walks through what happens, step by step.

### When you speak

1. You press **Start talking**. The browser asks a Convex action, [`voice.mintToken`](convex/voice.ts), for a pass. An action is the kind of Convex function that's allowed to call outside services. The pass has to be used within a minute, is good for transcription only, and is only handed to the person sitting that exam. The real AssemblyAI key stays on the server.
2. The browser streams the microphone straight to AssemblyAI ([src/lib/voice.ts](src/lib/voice.ts), [public/pcm-worklet.js](public/pcm-worklet.js)) and gets your words back as you say them.
3. About twice a second the browser passes the words so far to Convex ([`live.push`](convex/live.ts)). Anyone watching sees them arrive.

### When you hand in an answer

1. [`sessions.submitAnswer`](convex/sessions.ts) saves it. This is a mutation, Convex's word for a function that changes data, and it runs as one all-or-nothing step: the answer is saved, one answer comes off the day's free allowance ([convex/usage.ts](convex/usage.ts)), and the examiner is booked to run. If any part fails, none of it happens.
2. [`judge.evaluate`](convex/judge.ts), another action, sends the marking sheet and your answers so far to a model on Groq. If that model is busy or fails, the next one is tried ([convex/lib/llm.ts](convex/lib/llm.ts)).
3. [`sessions.applyJudgement`](convex/sessions.ts) decides what counts as proof, and the AI gets no vote in it. It looks for every quote in your own words ([convex/lib/quotes.ts](convex/lib/quotes.ts), [convex/lib/judging.ts](convex/lib/judging.ts)), throws out any verdict whose quote isn't there, and saves the rest.
4. Every screen showing that exam is subscribed to it, so yours and any watcher's redraw the moment the marks are saved.
5. If the examiner hasn't replied in time, a timer booked in step 1 marks the run as stalled, and you can ask again instead of watching a spinner.

### When something breaks

If the page hits an error nobody planned for, your browser sends a report to Sentry, so it can be fixed without anyone having to write in. A message meant for you, such as "that's every exam today's allowance covers", isn't an error and isn't reported.

A report holds the error's message, where in the code it happened, which page you were on and which browser you use. Before it leaves your browser, code takes these out ([src/lib/scrub.ts](src/lib/scrub.ts), tested in [tests/reporting.test.ts](tests/reporting.test.ts)):

- **What you did on the page.** No clicks, no key presses and no console lines, because any of them could hold your words.
- **Who you are.** No name, no cookies, and Sentry is told not to record your IP address. Your time zone is left out too.
- **The link to your exam.** A sitting's address is a key to it, so its id is replaced with `[id]`.
- **Anything after a `?` or `#` in an address.** The one-minute pass for the transcriber travels there.
- **What the backend said.** If a backend function failed, only its name and its request number are sent. The detail stays in Convex's own log.

Aloud never attaches an answer, a transcript or notes to a report, and an error's message is cut to 300 characters. Reports cover the page only: a failure inside a backend function shows in Convex's log, not in Sentry.

Where each mark goes, and what is on screen at each moment of a playback, is plain code with no browser in it ([src/lib/marks.ts](src/lib/marks.ts), [src/lib/playback.ts](src/lib/playback.ts)), so it is tested like the marking rules.

### Where things are

| Folder | What's in it |
| --- | --- |
| [convex](convex) | The backend: the tables ([schema.ts](convex/schema.ts)), exams, sittings, live words, the examiner run, voice passes and the daily allowance |
| [convex/lib](convex/lib) | The rules as plain functions with no database in them: checking quotes, applying verdicts, the examiner's instructions, the model fallback, reading a web page from a link |
| [src](src) | The pages and their parts |
| [src/lib](src/lib) | Where marks are drawn, playback timing, the microphone stream, error reports and their cleaning |
| [tests](tests) | 200 tests |
| [scripts](scripts) | Checks that run against the real services with no browser, the accuracy test, and the recorder for the demo video |
| [video](video) | The demo video, as code |
| [docs/accuracy](docs/accuracy) | The accuracy test's results, answer by answer |
| [plans](plans) | The plan, with its decision log and progress table |

## The demo video

A 91-second video walks through one exam, with captions and no sound ([download it](https://github.com/HamdanEsmail/aloud/raw/main/docs/aloud-demo.mp4), 3 MB). It is made by code in [video](video), not filmed: a page there replays one real spoken exam, sat on 19 December 2026 with a computer voice, using the app's own parts, and a script photographs that page thirty times for every second of video. It is not a screen recording, and its last card says so.

The two moving pictures on this page are cut from it: 20 seconds of the exam at the top, and 13 seconds of the quote check further down. GitHub doesn't play a video kept in a repository, which is why the link above downloads it. The copy kept here is a smaller one, 1280 pixels wide. The script makes the full-size one.

[video/README.md](video/README.md) lists what in it is real, what is redrawn, and how to make it again.

## The closest thing that already exists

Learning by explaining something back is an old idea, and Aloud is not the first app to put an AI on the other side. The closest one found while planning it is [ReExplain](https://devpost.com/software/reexplain-63e1dh). Going by its write-up, read on 18 December 2026: you upload a PDF and explain it to an AI learner, by voice or by typing, and a map of what you have mastered grows from one session to the next. It also keeps its data in Convex.

How the two differ:

- **ReExplain does two things Aloud doesn't.** It reads a PDF, and it remembers what you have mastered across sessions. In Aloud you paste text or a link to a web page, and each exam stands alone.
- **Aloud does two things ReExplain's write-up lists as still to come:** voice in real time, and clearer reasons for each judgement. In Aloud your words appear as you speak and a second screen can watch. Every mark sits on a quote of your own words, and code checks that the quote is there.
- **The roles are reversed.** In ReExplain you teach an AI learner. In Aloud an examiner marks you.

This compares what each one says it does. ReExplain's write-up was read, not its code, and the app itself was not tried. A web search also turns up other explain-it-back apps that were not looked at.

## What it can't do yet

- **A person at a real microphone hasn't tried it yet.** Speech has been tested with recordings of a computer voice in place of the microphone: in a browser, from a script, and as a whole two-answer exam (the one in the demo video). A real voice is still untested.
- **The free demo has a daily budget.** 240 marked answers and 40 written exams a day, shared by everyone. When it's spent, you're told when to come back.
- **No accounts.** Your browser keeps a random key that proves an exam is yours. Clear your browser data and you can't carry on with that exam, though its link still opens.
- **A link only works for a page anyone can open.** A page behind a login can't be read, and some sites refuse to be read at all. Then you're told to paste the text instead.
- **English only,** for now.
- **The examiner is still an AI model.** It can miss an explanation you gave. It missed none in the test above, but those answers were clean cases written for the test. What it can't do is credit you, or blame you, for words you never said: that check is code.
- **Nobody outside the project has used it yet.** Whether it helps a real student study is still a guess.

## Status

Built for [Build Break](https://buildbreak.sh), week 1. [hackathon.md](hackathon.md) is the build log and [plans](plans) holds the plan.

As of 19 December 2026: a whole exam works end to end against the real services, typed or spoken, from a sample, from pasted notes or from a pasted link. A second screen sees the words and the marks live, and the receipt can be played back. The examiner has been measured against marks set in advance, there is a demo video made by code, and page errors are reported to Sentry. It has been live at [ardent-warbler-386.convex.site](https://ardent-warbler-386.convex.site) since 19 December, served by Convex from the production backend. Checked there that day: an exam was written from a pasted link and a typed answer was marked on it, a recording played in place of a microphone came back word for word and was marked, a second screen watched that sitting, and a test error reached Sentry.

Next on the list: a real voice at a real microphone, then the Build Break submission. The order and the details are in [the plan](plans/pending/aloud-week-1.md).

## Run it yourself

You need Node.js 22 or newer and a free [Convex](https://convex.dev) account.

```
git clone https://github.com/HamdanEsmail/aloud.git
cd aloud
npm install
npm run dev
```

The first run signs you in to Convex and creates your own backend, then opens the site. To switch on the two main services, add `GROQ_API_KEY` and `ASSEMBLYAI_API_KEY` in the Convex dashboard, under Settings, then Environment Variables. Without them the app still runs: answers are typed, and the examiner says it isn't connected. Two more are optional: `FIRECRAWL_API_KEY` for exams from a link, and `SENTRY_DSN` for error reports.

Checks:

```
npm test
npm run lint
node --env-file=.env.local scripts/smoke.mjs
```

The first runs 200 tests: the marking rules, the code that places each mark, the scoring of the accuracy test, turning a web page into notes, the cleaning of error reports, and whole exams against faked replies from the AI and from Firecrawl. The second type-checks and lints. The third runs an exam against your real backend, with no browser or microphone.

More checks talk to the real services, once the keys are set:

```
npx convex run probe:examiner
npx convex run probe:tricks
npx convex run probe:build
npx convex run probe:example
npx convex run probe:link '{"url":"https://en.wikipedia.org/wiki/Testing_effect"}'
powershell -File scripts/make-test-voice.ps1
node --env-file=.env.local scripts/speech-probe.mjs --judge
```

The first asks each examiner model the same scripted question and shows how each one did. The second plays the trick answers. The third writes an exam from the example notes and shows its whole marking sheet. The fourth records the example shown on the home page. The fifth reads one web page through Firecrawl and shows the exam it would make from it, saving nothing. The last two make a spoken test recording with the Windows voice, stream it to the transcriber the way a browser would, and hand the words to the examiner.

The accuracy test, with `npm run dev` running in another window:

```
node scripts/accuracy.mjs --dry
node scripts/accuracy.mjs --fresh
```

The first scores the keyword matcher alone and uses none of the AI allowance. The second sends all 36 answers to the examiner, one request each. If the free service asks it to slow down, it stops and saves what it has, and running it again without `--fresh` carries on from there.

## Licence

Apache 2.0, the licence of the Convex starter this project began from. See [LICENSE.txt](LICENSE.txt). The typefaces have their own licence, linked above.
