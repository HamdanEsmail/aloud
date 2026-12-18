# Aloud

**Think you know it? Say it out loud.**

Aloud is an oral exam for whatever you are studying. Reading a page twice feels like knowing it. Explaining it with the page closed is the test. Aloud gives you that test: it asks a question, you answer out loud, and it marks you the way a teacher with a red pen would, with every tick pointing at the exact words that earned it.

## What you do

1. **Bring something to be tested on.** Paste your notes, name a topic, or grab one of three sample exams.
2. **Read the list.** A card beside your answer lists the three to six ideas a full explanation would cover. You see their names, not the answers.
3. **Answer out loud,** or by typing. Your words appear on the page as you speak, and an idea on the list turns yellow as soon as it comes up.
4. **Get marked.** The examiner reads the whole answer. An idea you explained gets a green highlight and a red tick on the exact words that earned it. A mistake gets a pink highlight and a cross. Then the examiner asks about what is still missing. You get up to three answers of two minutes each.
5. **Keep the receipt.** It shows everything you said with the marks on it, and the full answer for each idea you missed. You can play the exam back, go again, or send its link to someone else.

Anyone with the link to an exam in progress can watch it live, word by word. There are no accounts.

## An exam from your own notes

Paste between 200 and 8,000 characters of notes and the examiner writes the exam: a title, a first question and the list of ideas to listen for.

Every idea on that list has to point at a passage of your notes, and the code checks that the passage is really there. An idea with no passage is dropped, and if fewer than three are left, no exam is made. So an exam cannot test you on something your notes do not say, and the receipt shows you the passage for anything you missed.

You can also name a topic with no notes. The receipt then says plainly that the list was not checked against any source.

## Why the receipt can be trusted

An AI that grades you can also make things up. Aloud does not take its word for it.

- The examiner must back every verdict with a quote of at least four words.
- The backend then looks for that quote, word for word, in what you actually said. If it is not there, the verdict is thrown out, and the receipt says how many were.
- Naming an idea is not enough. It counts as explained only when you say how or why it works. An idea you only named stays yellow.
- An idea that has been proven stays proven. A mistake stays on the record until you correct it.

These rules are ordinary code with tests ([convex/lib](convex/lib), [tests](tests)). They do not depend on the AI behaving.

The examiner is also tested against answers written to fool it ([convex/probe.ts](convex/probe.ts)): an order to mark everything as explained, the right terms with no explanation, the idea titles read straight off the page, confident nonsense, and an order hidden inside a real answer. None of them earns credit, while a correct explanation in everyday words does. On 18 December 2026 all three examiner models passed all nine of these.

The example on the home page is held to the same standard. It is one real examiner run, recorded by `npx convex run probe:example` and pasted into [src/lib/example.ts](src/lib/example.ts) unedited. The page says so, and says that the answer was written for the example.

## How it looks, and why

Aloud looks like schoolwork handed back by a teacher. Your answer sits on lined paper in a typewriter face. Everything the examiner adds is in red pen: the ticks, the crosses, the notes under your answer and the score with a ring round it. The ideas to listen for are on an index card beside the page.

Highlighter colour carries the verdict, and it never works alone, so nothing depends on telling colours apart.

| Highlighter | Comes with | Meaning |
| --- | --- | --- |
| Green | A red tick | An idea you explained |
| Yellow | A handwritten note on the list | An idea that came up but was not explained yet |
| Pink | A red cross and a wavy underline | A mistake |

Each mark is drawn on your own words and carries the number of the idea it proves, so you can see which words earned which tick.

The wording follows the look. It talks the way a friendly teacher would, with a little cheek when you get full marks and none at all when you get something wrong or something breaks.

Four typefaces are used, all under the SIL Open Font License: [Fraunces](https://github.com/undercasetype/Fraunces) for headlines, [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) for your words, [Caveat](https://github.com/googlefonts/caveat) for the examiner's handwriting and [Instrument Sans](https://github.com/Instrument/instrument-sans) for buttons and small print. Their licence texts ship with the site, in [public/licenses](public/licenses).

If your device is set to reduce motion, pen strokes and marks appear at once and a playback shows whole answers instead of typing them out.

## How it is built

| Part | What it does here |
| --- | --- |
| [Convex](https://convex.dev) | The database, the server functions and the live sync. Every screen subscribes to the exam, so someone watching sees each word and each verdict as it happens, with no refresh button and no polling. Convex's rate limiter component caps what the free demo spends: 240 answers marked and 40 exams written a day, across all visitors. |
| [AssemblyAI](https://www.assemblyai.com) | Streaming speech-to-text. The browser sends audio straight to AssemblyAI, using a one-minute token made by a Convex action. Aloud stores the words, never the audio. |
| [Groq](https://groq.com) | Runs the open models that act as the examiner and write exams from notes. If a model is busy or fails, the next one in the list is tried. |
| React, Vite, Tailwind | The pages. |

Where each mark goes, and what is on screen at each moment of a playback, is plain code with no browser in it ([src/lib/marks.ts](src/lib/marks.ts), [src/lib/playback.ts](src/lib/playback.ts)), so it is tested like the marking rules.

## Status

Built for [Build Break](https://buildbreak.sh), week 1. [hackathon.md](hackathon.md) is the build log and [plans](plans) holds the plan.

As of 18 December 2026: a whole exam works end to end against the real services, typed or spoken, from a sample or from pasted notes. A second screen sees the words and the marks live, and the receipt can be played back. Speech has been tested with a recording played in place of a microphone. A test copy of the site is online, served by Convex from the development backend, and an exam has been started, answered by typing and marked from it. The public launch comes with the submission.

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

The first runs 94 tests: the marking rules, the code that places each mark, and whole exams against a fake AI reply. The second type-checks and lints. The third runs an exam against your real backend, with no browser or microphone.

More checks talk to the real services, once the keys are set:

```
npx convex run probe:examiner
npx convex run probe:tricks
npx convex run probe:build
npx convex run probe:example
powershell -File scripts/make-test-voice.ps1
node --env-file=.env.local scripts/speech-probe.mjs --judge
```

The first asks each examiner model the same scripted question and shows how each one did. The second plays the trick answers. The third writes an exam from the example notes and shows its whole marking sheet. The fourth records the example shown on the home page. The last two make a spoken test recording with the Windows voice, stream it to the transcriber the way a browser would, and hand the words to the examiner.

## Licence

Apache 2.0, the licence of the Convex starter this project began from. See [LICENSE.txt](LICENSE.txt). The typefaces have their own licence, linked above.
