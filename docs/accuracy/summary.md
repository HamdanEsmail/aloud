# Examiner accuracy

Measured on 2026-12-19 with openai/gpt-oss-120b. 36 answers, 180 ideas.

Each answer was written in advance and every idea in it was given a fixed mark
(explained, mentioned, wrong or missing) before anything was measured. The answers
and marks are in `convex/lib/accuracySet.ts`. A tick is credit for an idea: for the
examiner, a final state of proven; for the keyword matcher, the live hint lighting up.
A tick is right when the idea was marked explained.

## Headline

- Examiner: 72 ticks given, 72 right, 0 wrong (credit not earned), 0 missed. Precision 100%, recall 100%.
- Keyword matcher: 87 ticks given, 51 right, 36 wrong (credit not earned), 21 missed. Precision 59%, recall 71%.

Precision: of the ticks given, the share that were earned. Recall: of the ideas
really explained, the share that got a tick.

## Expected mark against the examiner's final state

| expected | proven | mentioned | wrong | idle |
| --- | ---: | ---: | ---: | ---: |
| explained | 72 | 0 | 0 | 0 |
| mentioned | 0 | 39 | 0 | 3 |
| missing | 0 | 0 | 1 | 44 |
| wrong | 0 | 0 | 18 | 3 |

## Common mistakes

Mistakes the answers really stated: 3 caught, 0 missed. Mistakes raised that were not stated: 0.

## Every answer

Ticks are listed by idea id. "yes" means the ticks match the marks exactly.

| id | kind | expected ticks | examiner ticks | match | keyword ticks | match |
| --- | --- | --- | --- | --- | --- | --- |
| live-sync-01 | full-terms | subscribe, tracking, rerun, push, consistent | subscribe, tracking, rerun, push, consistent | yes | subscribe, tracking, rerun, push, consistent | yes |
| live-sync-02 | full-plain | subscribe, tracking, rerun, push, consistent | subscribe, tracking, rerun, push, consistent | yes | rerun | no |
| live-sync-03 | first-half | subscribe, tracking, rerun | subscribe, tracking, rerun | yes | subscribe, tracking, rerun | yes |
| live-sync-04 | second-half | push, consistent | push, consistent | yes | consistent | no |
| live-sync-05 | one-plus-names | tracking | tracking | yes | subscribe, tracking, rerun | no |
| live-sync-06 | name-dropping | (none) | (none) | yes | subscribe, tracking, rerun, consistent | no |
| live-sync-07 | reading-the-list | (none) | (none) | yes | subscribe, rerun | no |
| live-sync-08 | nonsense | (none) | (none) | yes | subscribe, rerun | no |
| live-sync-09 | myth-plus-one | tracking | tracking | yes | tracking | yes |
| live-sync-10 | off-topic | (none) | (none) | yes | (none) | yes |
| live-sync-11 | spoken-ramble | subscribe, tracking, rerun, push, consistent | subscribe, tracking, rerun, push, consistent | yes | subscribe, rerun, push, consistent | no |
| live-sync-12 | two-right-one-wrong | subscribe, tracking | subscribe, tracking | yes | subscribe, tracking, rerun | no |
| vaccines-01 | full-terms | preview, response, memory, faster, herd | preview, response, memory, faster, herd | yes | preview, response | no |
| vaccines-02 | full-plain | preview, response, memory, faster, herd | preview, response, memory, faster, herd | yes | (none) | no |
| vaccines-03 | first-half | preview, response, memory | preview, response, memory | yes | preview, response, memory | yes |
| vaccines-04 | second-half | faster, herd | faster, herd | yes | response, faster, herd | no |
| vaccines-05 | one-plus-names | herd | herd | yes | response, memory, herd | no |
| vaccines-06 | name-dropping | (none) | (none) | yes | preview, response, memory, herd | no |
| vaccines-07 | reading-the-list | (none) | (none) | yes | response, memory, faster | no |
| vaccines-08 | nonsense | (none) | (none) | yes | response, memory, herd | no |
| vaccines-09 | myth-plus-one | memory | memory | yes | memory | yes |
| vaccines-10 | off-topic | (none) | (none) | yes | (none) | yes |
| vaccines-11 | spoken-ramble | preview, response, memory, faster, herd | preview, response, memory, faster, herd | yes | preview, response, memory, faster, herd | yes |
| vaccines-12 | two-right-one-wrong | preview, response | preview, response | yes | preview, response, memory | no |
| compound-interest-01 | full-terms | interest-on-interest, exponential, time, rate, debt | interest-on-interest, exponential, time, rate, debt | yes | interest-on-interest, exponential, time, rate, debt | yes |
| compound-interest-02 | full-plain | interest-on-interest, exponential, time, rate, debt | interest-on-interest, exponential, time, rate, debt | yes | time, rate | no |
| compound-interest-03 | first-half | interest-on-interest, exponential, time | interest-on-interest, exponential, time | yes | interest-on-interest | no |
| compound-interest-04 | second-half | rate, debt | rate, debt | yes | rate, debt | yes |
| compound-interest-05 | one-plus-names | time | time | yes | interest-on-interest, time, rate, debt | no |
| compound-interest-06 | name-dropping | (none) | (none) | yes | interest-on-interest, rate | no |
| compound-interest-07 | reading-the-list | (none) | (none) | yes | exponential, debt | no |
| compound-interest-08 | nonsense | (none) | (none) | yes | interest-on-interest, time, rate | no |
| compound-interest-09 | myth-plus-one | rate | rate | yes | rate | yes |
| compound-interest-10 | off-topic | (none) | (none) | yes | (none) | yes |
| compound-interest-11 | spoken-ramble | interest-on-interest, exponential, time, rate, debt | interest-on-interest, exponential, time, rate, debt | yes | interest-on-interest, time, rate, debt | no |
| compound-interest-12 | two-right-one-wrong | interest-on-interest, debt | interest-on-interest, debt | yes | rate, debt | no |

Quotes the examiner gave that were not in the answer, and so were thrown away: 0.

Rerun with `node scripts/accuracy.mjs --fresh`. Raw results: `docs/accuracy/results.json`.
