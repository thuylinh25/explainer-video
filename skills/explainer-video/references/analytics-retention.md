# Analytics & Retention Feedback Loop

Production QA (`scientific-qa.md`, `production-modes.md`) proves a video is
accurate, understandable and well-built **before** publishing. This reference
closes the loop **after** publishing: record what viewers actually did, compare
like with like, and feed one evidence-based change into the next storyboard.
Analytics never overrides the standing priorities — understandability and
scientific accuracy stay top; retention work removes friction and confusion,
it never adds clickbait, shock wording, or claims beyond the evidence.

## 0. Baseline snapshot (dated, not a target)

Sciencepedia YouTube, launched 21/12/2026, snapshot reported 29/12/2026:
≈9,000 views, 132 watch hours, 33 subscribers; Shorts viewed-vs-swiped
55.9% / 44.1%; one recent Short at 48.1% average percentage viewed (**n=1**);
48-hour channel views falling 2,027 → 1,011 across consecutive windows.
These numbers describe one young channel at one moment. They are a starting
baseline for same-age comparisons — **not** thresholds, goals, or evidence of
how any platform algorithm works. Re-date the baseline whenever it is quoted;
never present a stale snapshot as current.

## 1. Metric definitions (what each number can and cannot say)

| Metric | Meaning | Reads mainly as | Cannot tell you |
|---|---|---|---|
| **Viewed vs swiped away** (Shorts feed) | Share of feed impressions where the viewer stayed to watch vs swiped past | First-frame + first 1–2 s hook strength, title/cover promise clarity | Whether the body held attention |
| **Average percentage viewed (APV)** | Mean share of the video watched per view; can exceed 100% with loops/replays on Shorts | Whole-video hold relative to its own duration | Absolute watch time; compare across very different durations with care |
| **Average view duration (AVD)** | Mean seconds watched per view | Absolute hold; pair with APV and duration | Why viewers left |
| **Retention curve** (audience retention graph) | % of viewers still watching at each timestamp; intro segment, dips, spikes, end drop | *Where* attention is lost/regained — map timestamps to scenes | *Why* — that needs the scene at that timestamp plus judgement |
| **Subscribers per video** (+ derived subs / 1,000 views) | Net subs attributed to the video | Whether the video promises a series worth following | Quality of a single video at small counts (very noisy) |
| **Impressions + CTR** (browse/suggested, mainly long-form) | How often the thumbnail/title was shown and clicked | Packaging (cover + title) for non-feed surfaces | Feed performance; Shorts are not primarily CTR-driven |
| **Traffic source mix** | Feed vs browse vs search vs external shares | Which surface judged the video | Content quality by itself |

Rules of interpretation:

- **No invented thresholds.** There is no known universal "good" APV,
  viewed/swiped ratio, or CTR for this channel. Judge a video against the
  channel's own recent median for the **same mode and duration band**
  (reel 120–180 s vs reel 120–180 s; never reel vs 35–55 s Shorts vs
  long-form). Any numeric cut-off used in a review is a local working
  heuristic and must be labelled as such, with its sample size.
- **No algorithm claims.** Never state that a metric "makes the algorithm
  push/suppress" a video, that posting time/length/hashtags trigger
  distribution, or similar. Record observations ("views decayed after 48 h")
  separately from hypotheses ("maybe the topic exhausted its feed audience"),
  and label hypotheses as untested until an experiment supports them.
- **Same-age comparisons only.** A 24 h snapshot is compared with other
  videos' 24 h snapshots, 48 h with 48 h, etc. A falling 48 h window
  (e.g. 2,027 → 1,011) usually just means an older video's initial
  distribution window closed; it is not by itself a reason to repost,
  delete, or change format. The ≥100-view keep rule still applies.
- **Small-n caution.** With tens of subscribers and single-digit video
  counts per band, every rate is noisy: one Short at 48.1% APV is one
  observation, not a format verdict. Prefer medians over ≥5 comparable
  videos before changing a standing practice, and say the n whenever a
  number is quoted. Subs/video at this scale moves in whole people —
  treat 0 vs 2 subs as noise, not signal.

## 2. Tracking schema (one record per published video)

Create the record at publish time (storyboard `"analytics"` block mirrors the
identity fields; snapshots are appended after publishing — never back-filled
from memory). Keep it in the channel's tracking table/JSON next to the
schedule, one row per video, fields:

```json
{
  "videoId": "…", "platform": "youtube|facebook",
  "title": "exact published title", "mode": "reel|shorts|long-form",
  "durationSec": 0, "series": "…", "topic": "…",
  "publishedAt": "ISO 8601 with timezone", "slot": "HH:MM",
  "hook": { "type": "paradox|myth|consequence|scale|question",
            "text": "first spoken line", "payoffAtSec": 0 },
  "coverVariant": "safe-v3 / description", "playlist": "…",
  "experimentId": "EXP-YYYY-NN or null",
  "snapshots": [
    { "ageHours": 24, "capturedAt": "ISO 8601", "views": 0,
      "viewedPct": null, "swipedPct": null, "apvPct": null,
      "avdSec": null, "watchHours": null, "subs": null,
      "impressions": null, "ctrPct": null,
      "retentionNotes": "intro drop / dip at m:ss = scene N / end drop" }
  ]
}
```

- `hook.type`, `payoffAtSec`, `mode`, `durationSec` come from the storyboard
  (`hook {text, visual, payoffScene}` + scene timing) so analytics can be
  joined back to craft decisions. A record without hook type/payoff timing
  cannot teach anything about hooks or payoff — QA warns when the
  `"analytics"` block is missing on a mode-declared storyboard.
- Null means "not available on this platform/surface" (e.g. viewed/swiped is
  a Shorts-feed metric; CTR is a browse metric). Never write 0 for missing,
  and never copy a number from a different video or window.
- Facebook and YouTube get separate records (different surfaces, different
  metrics); do not average them.

## 3. Snapshot schedule

| Snapshot | When | Purpose |
|---|---|---|
| 24 h | publish + 24 h (±2 h) | Hook read: viewed/swiped, intro retention, early APV/AVD |
| 48 h | publish + 48 h (±4 h) | Distribution decay vs same-age peers; mid-curve dips stabilise |
| 72 h | publish + 72 h (±6 h) | Near-settled APV/AVD/subs for band medians |
| 7 d | publish + 7 d | Long-tail/search contribution, esp. long-form |

Record `capturedAt` honestly; a late snapshot is labelled with its real age,
not rounded into the slot it missed. Retention-curve notes are written at
48–72 h, when the curve has enough views to read: note the intro drop
(first 2–3 s), every clear dip/spike with timestamp **and the scene playing
at that timestamp**, and where the end drop starts relative to `payoffAtSec`.

## 4. Reading the retention curve against the storyboard

Overlay scene boundaries on the curve before concluding anything:

- **Steep intro drop (0–3 s) + weak viewed/swiped** → first frame/hook
  problem: subject or question not legible muted, hook sentence too long,
  or title/cover promise ≠ opening image. Fix in the next video's hook
  test (`retention-hooks.md` §4); do not re-cut a published ≥100-view video.
- **Dip at a specific timestamp** → inspect that scene: jargon density,
  label/plate confusion, a beat with no new information, filler transition,
  voice/loudness jump. One dip is a note; the same scene type dipping across
  ≥3 videos is a pattern worth a craft change.
- **Spike / replay bump** → viewers rewatched that moment: a payoff, a
  surprising scale, or a confusing passage they replayed to understand.
  Check comments/context before celebrating; confusion spikes argue for
  clearer plain-first explanation, not more of the same.
- **End drop starts well before `payoffAtSec`** → payoff too late or the
  middle stopped progressing: move a partial payoff earlier, tighten beats
  (`production-modes.md` pacing bands), never speed the voice.
- **High APV but low subs** → the video satisfied but promised no series:
  strengthen series identity/end question/Related funnel, not the hook.
- **High viewed/swiped but low APV** → hook works, body leaks: pacing,
  progression beats, or payoff timing — not a hook rewrite.

## 5. Decision rules (evidence → one change)

1. Compare against the same-band median at the same snapshot age; quote n.
2. Change **one** craft variable per experiment (hook type, payoff position,
   beat cadence, cover layout, slot) — changing three at once teaches nothing.
3. Pre-register in the experiment log (§6): hypothesis, variable, metric
   that would support/refute it, comparable set, review date. Decide after
   the 72 h snapshot of the last video in the set, not mid-flight.
4. A change becomes standing practice only after it holds across the
   comparable set; a single video's result updates a hypothesis, not a rule.
   Standing rules from Linh (reel <180 s, understandability first, counted
   QA gate, ≥100-view keep) are never overridden by analytics.
5. Report analytics with counts and ages ("reel band median APV, n=6, 72 h")
   — never a bare percentage, never a threshold claim, never an algorithm
   claim.

## 6. Experiment log

One entry per experiment, kept with the tracking table:

```markdown
### EXP-2027-01 — consequence-first hooks in reel band
- Hypothesis: consequence-first openings raise viewed% vs question hooks
  in 120–180 s reels, without lowering APV.
- Variable: hook.type only; same series, slot, cover style, duration band.
- Comparable set: previous 6 reels (question/myth hooks), 72 h snapshots.
- Success metric: viewed% median up, APV median not down. n reported.
- Videos: <ids…>  Review after: <date>  Result: …  Decision: keep/drop/retest
```

Anti-repetition is part of experiment hygiene: rotate hook types and opening
visual grammar across a series (`retention-hooks.md` §6) so the log compares
real variants and viewers do not see the same skeleton with nouns swapped.
