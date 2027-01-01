# Production Modes, Hooks, Continuity & Originality

Applies to every Sciencepedia educational video, on top of
`scientific-qa.md` (accuracy = comprehensibility = retention, no misleading
clickbait) and `sciencepedia-lessons.md` (role model, pronunciation, cover,
CC-off, publishing). Passing these checks improves craft and policy hygiene;
**nothing here guarantees YouTube monetization eligibility** — reused-content
and advertiser decisions are YouTube's, case by case. Never claim otherwise.

## 1. Choose the mode first

| | SHORTS (ordered only) | **REEL (default)** | LONG-FORM |
|---|---|---|---|
| Duration | **35–55 s** target | **120–180 s** target, hard cap <180 s (56–119 s allowed when the mechanism honestly needs less — never pad up, never cut down to fit) | **5–8 min** (300–480 s) target |
| Aspect | 9:16, 1080×1920 | 9:16, 1080×1920 | 16:9, 1920×1080 native (never crop-cover a vertical) |
| Promise | One clear scientific question, answered completely | One core question/mechanism, answered completely with progression beats | One guiding question, deeper mechanism, evidence, limits |
| Structure | Hook → mechanism in 3–5 beats → payoff/conclusion | Hook → setup → escalation beats with midpoint turn → payoff + closing comment question | Hook → chapters with narrative progression → synthesis |
| Pacing | Focal change every 2–4 s; no dead air; dense but one idea per beat | Focal change every 3–5 s; new sub-question/contrast every ~20–30 s; illustration ≤20 s/scene | Focal change every 3.5–5 s; chapter resets re-hook |
| Narration budget | ≈90–140 words VI (≈2.6 words/s); cut words, never speed the voice | ≈310–470 words VI at 120–180 s; length is earned by beats, not filler | ≈800–1,250 words VI; write chapters before scenes |

Sciencepedia reels default to the concise under-3-minute format
(≈2–3 min, <180 s rule) — Linh, 2026-12-22: "không rút ngắn reel" (do not
shorten reels). Do not cut a reel down to 35–55 s, score a ≈140–150 s reel
as failing, or recommend shortening it to fit the Shorts frame. The 35–55 s
SHORTS mode applies only when Linh explicitly orders it for that video;
likewise long-form only on request. A topic that cannot be answered honestly
under 180 s is split into a series or promoted to long-form — never crammed,
never voice-sped.

Declare the mode in `storyboard.json`
(`"mode": "reel" | "shorts" | "long-form"`) or pass `--mode` to the QA CLI.
QA blocks out-of-range duration in that mode: reel >180 s is a major finding
(hard cap), reel <56 s is flagged to confirm it is not an un-ordered Shorts
cut, and 56–119 s is noted as below the default band (informational — a
mechanism that honestly finishes early is fine; padding to reach 120 s is
not). Undeclared mode keeps legacy behaviour (no duration gate).

### Long-form role model — Tập 3 “Cuộc chiến trong máu” v2 (Linh, 2026-12-24)

The reference for Sciencepedia long-form is **Tập 3 “CUỘC CHIẾN TRONG MÁU:
KHI CƠ THỂ BỊ TẤN CÔNG” v2**:
`out/immune-war-ep3-16x9-v2-camera-ambient.mp4` (1920×1080, 24 fps, 570.88 s,
89 scenes / 89 illustrations, ≤9.9 s/scene, YouTube `ppSpMl1JZuA`), superseding
the bone-marrow fixed cut of 2026-12-22 (history/voice-subtitle reference
only). DNA v6 remains the vertical-reel role model. Match
the role model's contract: one guiding question; consequence hook; continuous
chapter journey with sub-question + re-hook + hand-off per chapter; **one
scene-specific illustration per scene** (chapter mockups lock identity only —
never crop/flip a handful of chapter images across the whole film); scenes
≤10 s per illustration; **no top black bar, HOOK/chapter title, or scene counter** — only the
structure label and verbatim subtitles; labels change on the spoken cue and
the anchor touches the named structure in that scene's own image (never one
fixed anchor reused across differently cropped/flipped backgrounds); audit
the midpoint frame of **every** scene from the final file; stable camera with
no cyclic zoompan/sine pan/shake/flicker (a clean static hold beats fake
motion); locked continuity bible; fact-check, QA pre/post and recorded final
review before export. Full rule: `sciencepedia-lessons.md`, “ROLE MODEL
VIDEO DÀI”.

## 2. The 1–3 second hook (Shorts-critical)

The first frame must already show the subject, title/question, one label and
the first subtitle cue — muted viewers must get it (no highlight panel, per
role model). Within 1–3 s the viewer hears/sees a real tension:

- **Paradox**: "Gan không đau, vậy vì sao bệnh gan bị phát hiện muộn?"
- **Scale/number with source**: a sourced figure made physical on screen.
- **Myth correction**: state the common belief, visibly mark the false word.
- **Consequence first**: show the end state, then rewind to the mechanism.
- **Impossible-looking image**: the real structure doing something surprising.

Rules: hook question = title promise = what the conclusion answers; no
greeting, no "hôm nay chúng ta sẽ tìm hiểu", no shock/secret/miracle wording.
Record it in the storyboard: `"hook": {"text": "...", "visual": "...",
"payoffScene": n}`. QA flags a missing hook, a hook scene starting after 3 s,
and a hook whose keywords never return in the body/conclusion.

Long-form uses the same hook, then a 15–30 s roadmap ("ba bước…") and a
re-hook at each chapter boundary: a new sub-question, not a recap slide.

## 3. Continuous storytelling

- One causal chain: each scene answers the question the previous scene raised
  and raises the next. Write the bridge sentence before the scene body.
- Concepts are introduced before use; the conclusion only uses explained ideas
  and explicitly answers the hook.
- Long-form chapters (`"chapters": [{"title","start","question"}]`) each have
  a sub-question, a mechanism, and a hand-off line to the next chapter.
  Chapters are narrative turns, not a table of contents read aloud.
- No scene exists only to fill time; if removing it changes nothing, remove it.

### 3.1 Progression beats, payoff timing, pacing by band

Full table: `retention-hooks.md` §5. The load-bearing rules:

- **1–2 s hook test** before TTS (`retention-hooks.md` §4): muted first
  frame legible, tension inside the first sentence, three-answer check
  (about what / what is unresolved / what will I understand).
- **Beats, not filler**: each beat changes what the viewer knows or expects
  (causal step, contrast, answered sub-question raising the next). Reel
  120–180 s needs a midpoint turn — partial answer, scale change, or
  complication — so the second half is not the first half continued.
- **Payoff timing**: partial payoff by the midpoint (reel/long-form),
  full payoff in the final ~10–15%, then exactly one closing comment
  question. `hook.payoffScene` must exist, contain the hook's key terms,
  and not end before the midpoint; QA checks all three. Payoff-then-padding
  and payoff deferred past the format cap are both defects.
- **Pacing bands**: Shorts focal change 2–4 s; reel 3–5 s with a
  sub-question/contrast every ~20–30 s; long-form 3.5–5 s with chapter
  re-hooks. Illustration ≤20 s/scene in every band. These are craft
  heuristics for comprehensibility and attention, not platform thresholds —
  analytics (`analytics-retention.md`) judges them against the channel's
  own same-band medians, never against invented cut-offs.

## 4. Visual continuity bible

Before scene 1, lock a continuity bible in the storyboard and reuse it
verbatim in every scene prompt/render:

```json
"continuity": {
  "subject": "same liver, same gallbladder position, same scale reference",
  "environment": "deep teal volumetric void, wet organic surfaces",
  "lighting": "warm key upper-left, teal rim, soft bokeh layers",
  "palette": ["#0b2e35", "#e8a04c", "#f3e9d2"],
  "camera": "slow dolly 13–15%/scene, arc pan, ±1.5° roll",
  "typography": "one small label, halo leader line touching the structure"
}
```

Same subject identity, environment, light direction, palette and label style
across scenes; change angle/crop/zoom deliberately, never identity. A scene
that breaks the bible needs a narrative reason recorded in `transition`.
QA flags a missing bible (major) and near-duplicate consecutive visuals.

## 5. Meaningful animation & camera

- Motion must demonstrate the mechanism (flow direction, binding, growth,
  blockage), not decorate. If motion implies a false mechanism (teleporting,
  infinite zoom, particles crossing a membrane they cannot cross), redesign
  or label it schematic/not-to-scale on screen.
- Camera moves reveal scale or follow the causal agent; earned holds on the
  payoff. No aimless float, no shake for energy, labels never jitter —
  anti-flicker leader lines per `sciencepedia-lessons.md`.
- Progressive build in narration order: container → structure → highlight on
  the punchline word → hold 0.8–1.2 s (Shorts: 0.5–0.8 s).

## 6. Narration–visual synchronization

- Timeline comes from real audio (silence-aligned cues), never equal splits.
- Each scene declares `"syncCue": "<exact narration phrase>"` — the phrase
  whose onset triggers the visual change/label. The named structure appears
  and is labeled within ±0.5 s of being spoken; labels leave when the topic
  leaves. Subtitles are verbatim, short cues, safe-zone.
- QA flags scenes without a sync cue and sync phrases absent from narration.

## 7. Original educational value & anti-generic checks

Every video must add something a template cannot: an original analogy grounded
in the mechanism, a worked example, a comparison, a misconception correction,
or a visualization built from the actual data/structure. Declare it:
`"originality": {"contribution": "...", "analogy": "...", "notReused": "..."}`.

Reject mass-produced AI patterns before render:
- Generic openings ("Bạn có biết…", "Trong thế giới ngày nay…", "Hãy cùng khám phá").
- Stock transitions and filler ("Điều thú vị là", "Không chỉ vậy mà còn") repeated across scenes/videos.
- Same visual with only the title swapped; same script skeleton across a series with nouns replaced.
- Unlabeled glowing blobs, plastic/candy anatomy, structures that don't match the narration.
- Lists read aloud without a mechanism; conclusions that restate the title.

QA flags generic phrases, repeated scene visuals/narration (including
non-consecutive near-duplicates), repeated filler phrases, and a missing
originality declaration. A human still judges whether the contribution is real.

### 7.1 Anti-repetition across a series

Single-video checks cannot catch a series skeleton. Across consecutive
episodes rotate hook type, opening visual grammar (first-shot scale, camera
move, label position), analogy domain, and payoff shape; never three
same-type hook openings in a row (`retention-hooks.md` §6). Review the new
script against the last 3–5 episode scripts for shared sentence frames with
nouns swapped. Locked terminology, plain-first glosses, funnel CTA and
safety lines repeat verbatim on purpose and are exempt.

## 8. Final review before export (mandatory)

After QA post passes and before export/publish, one explicit final review —
record `"finalReview": {"reviewer","date","checks":{...}}` in the storyboard
or QA notes, covering: hook answered; science spot-checked against sources;
continuity bible held in extracted keyframes; sync cues hit on the real file;
subtitles verbatim + safe zone; cover safe-zone; audio loudness/voice match;
no generic-pattern flags left unexplained. Export only with no critical/major
findings; minor findings are fixed or explicitly accepted with a reason.

## 9. Post-publish analytics (close the loop)

Every published video gets a tracking record and 24/48/72 h (+7 d) snapshots
per `analytics-retention.md`: viewed/swiped, average percentage viewed, AVD,
retention-curve notes mapped to scenes, subs/video, hook type and payoff
timestamp joined from the storyboard. Declare the identity fields in the
storyboard (`"analytics": {"hookType", "payoffAtSec", "series",
"experimentId"}`); QA warns when a mode-declared storyboard has no analytics
block (post gate) and validates snapshot ages/duplicates when snapshots are
recorded. Compare only same mode, same duration band, same snapshot age,
against the channel's own medians with n stated; no invented thresholds, no
algorithm claims, one craft variable per experiment. Analytics informs the
next storyboard's hook/pacing/payoff choices — it never overrides
understandability, accuracy, the <180 s reel rule, or the ≥100-view keep rule.
