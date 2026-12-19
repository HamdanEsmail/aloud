# The demo video

A 91-second video of Aloud with its captions drawn in. It is made by code in this folder, not filmed or edited by hand, so it can be made again whenever the app changes.

Running the render writes the finished files to `video/out/`, which is not kept in the repository:

- `aloud-demo.mp4`, 1920 by 1080, 30 pictures a second, no sound
- `aloud-demo.srt` and `aloud-demo.vtt`, the same captions as text, for players that show their own

Two small copies made from that file are kept in `docs/`, for the main README:

- `docs/aloud-demo.mp4`, the whole video at 1280 by 720
- `docs/demo.gif`, 20 seconds of the exam scene, 800 pixels wide, ten pictures a second
- `docs/trust.gif`, 13 seconds of the scene where a made-up quote is thrown out, made the same way from `-ss 60.1 -t 12.9`

They are cut with the `ffmpeg` that `npm install` puts in this folder, at `node_modules/ffmpeg-static/`:

```
ffmpeg -i out/aloud-demo.mp4 -vf "scale=1280:-2:flags=lanczos" -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart -an ../docs/aloud-demo.mp4
ffmpeg -ss 20.6 -t 19.7 -i out/aloud-demo.mp4 -vf "fps=10,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" ../docs/demo.gif
```

## What is real in it

The exam in the video was really sat. On 19 December 2026, `scripts/record-demo.mjs` started an exam on the vaccines sample and answered it twice out loud, with a computer voice reading two short scripts (`scripts/demo/`). The sound went to the real transcriber and the words to the real examiner. Everything that came back was saved to `video/data/demo.json`: each change to the words on screen and when it arrived, how loud each moment was, and the exam exactly as the page saw it after each answer.

The video replays that file. Nothing in it is edited by hand.

| On screen | Where it comes from |
| --- | --- |
| The words arriving | The transcriber's own updates, in order, at the pace they came. The screen says how much each answer is sped up |
| The yellow "heard that" hints | The same keyword matcher the live page uses, run on the words so far |
| The ticks, the cross and the scores | The examiner's verdicts from that sitting, placed by the same code the receipt uses |
| The follow-up question | The one the examiner asked |
| "Found, word for word" and "not in your words" | The backend's quote check, run in the page on what was said |
| The exam written from notes | One real run on the example notes, with the time it took |

Three things are not a recording, and the video says so where it matters:

- **The picture is redrawn, not captured.** The pages, the lined paper, the list of ideas and the pen marks are the app's own parts (`src/components`), laid out for a video. It is not a screen recording, and the last card says so.
- **The voice was a computer's.** No person spoke. A real voice at a real microphone is still the next test.
- **One quote is made up on purpose.** The scene about trust shows a quote the learner never said being thrown out. That quote was written for the video, and the slip it is on says so. The check that rejects it is the real one.

The phone in the corner shows what a second screen on the same link sees. The app does send those words out live, and that was tested separately. In the video the phone is drawn from the same recording as the main page.

## How it is made

Every scene works out its whole picture from one number: how many milliseconds into the video we are. Nothing runs on a timer. Ask for the same moment twice and you get the same picture.

That is what lets `render.mjs` photograph it. It starts the project's own dev server, opens `video/index.html` in a browser with no window, and then, thirty times for every second of video, tells the page the time and takes a picture. The pictures go straight into ffmpeg, which packs them into the MP4.

The app's own parts animate with CSS, which normally runs on the real clock. `clock.ts` takes them off it: before each picture it pauses every animation on the page and sets it to where it should be at the video's time. So a tick that started 200 milliseconds ago in the video is always exactly 200 milliseconds drawn, however long the picture took.

| File | What it holds |
| --- | --- |
| `timeline.ts` | When each scene starts and ends, and every caption |
| `scenes/` | The scenes: the opening, the exam, the trust check, and the ending |
| `data.ts` | The recorded exam, with types, and where its marks go |
| `clock.ts`, `lib.ts` | The one clock, and the small maths for movement |
| `reel.css` | The video's own styles. The look itself comes from the app's stylesheet |
| `render.mjs` | Turns the page into the MP4 and the caption files |

## Make it yourself

```
cd video
npm install
node render.mjs
```

`npm install` here fetches two tools that only the video needs: `puppeteer-core`, which drives a browser, and `ffmpeg-static`, which is the video encoder. The render uses a browser that is already installed (Edge or Chrome) and downloads none. It takes about five minutes.

To look at the video without rendering it, run `npm run dev` in the project folder and open `/video/index.html`. Add `?t=31500` to the address to stop at one moment, 31.5 seconds in.

```
node render.mjs --still=5000,31500        single pictures, in video/out/stills/
node render.mjs --from=16000 --to=30000   only part of the video
```

To record the exam again, with your own backend and keys set up as the main README describes:

```
powershell -File scripts/make-test-voice.ps1 -Name demo-answer-1 -TextFile scripts/demo/answer-1.txt -Voice "Microsoft Zira Desktop"
powershell -File scripts/make-test-voice.ps1 -Name demo-answer-2 -TextFile scripts/demo/answer-2.txt -Voice "Microsoft Zira Desktop"
node --env-file=.env.local scripts/record-demo.mjs
```

The scenes read their times from the recording, so a new recording changes the video's length to match.
