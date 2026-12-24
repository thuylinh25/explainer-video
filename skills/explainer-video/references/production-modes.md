# Production Modes, Hooks, Continuity & Originality

Applies to every Sciencepedia educational video, on top of
`scientific-qa.md` (accuracy = comprehensibility = retention, no misleading
clickbait) and `sciencepedia-lessons.md` (role model, pronunciation, cover,
CC-off, publishing). Passing these checks improves craft and policy hygiene;
**nothing here guarantees YouTube monetization eligibility** — reused-content
and advertiser decisions are YouTube's, case by case. Never claim otherwise.

## 1. Choose the mode first

| | SHORTS | LONG-FORM |
|---|---|---|
| Duration | **35–55 s** target | **5–8 min** (300–480 s) target |
| Aspect | 9:16, 1080×1920 | 16:9, 1920×1080 native (never crop-cover a vertical) |
| Promise | One clear scientific question, answered completely | One guiding question, deeper mechanism, evidence, limits |
| Structure | Hook → mechanism in 3–5 beats → payoff/conclusion | Hook → chapters with narrative progression → synthesis |
| Pacing | Focal change every 2–4 s; no dead air; dense but one idea per beat | Focal change every 3.5–5 s; chapter resets re-hook |
| Narration budget | ≈90–140 words VI (≈2.6 words/s); cut words, never speed the voice | ≈800–1,250 words VI; write chapters before scenes |

Sciencepedia reels default to the concise under-3-minute format
(≈2–3 min, <180 s rule) — Linh, 2026-12-22: "không rút ngắn reel" (do not
shorten reels). Do not cut a reel down to 35–55 s, score a ≈140–150 s reel
as failing, or recommend shortening it to fit the Shorts frame. The 35–55 s
SHORTS mode applies only when Linh explicitly orders it for that video;
likewise long-form only on request. A topic that cannot be answered honestly
under 180 s is split into a series or promoted to long-form — never crammed,
never voice-sped.

Declare the mode in `storyboard.json` (`"mode": "shorts" | "long-form"`) or
pass `--mode` to the QA CLI. QA blocks out-of-range duration in that mode.

### Long-form role model — bone marrow fixed cut (Linh, 2026-12-22)

The reference for Sciencepedia long-form is **“Hàng Tỷ Tế Bào Máu Được Tạo Ra
Mỗi Ngày Như Thế Nào? Khám Phá Tủy Xương 3D” (fixed cut)**:
`out/bone-marrow-longform-16x9-final-fixed.mp4` (1920×1080, 24 fps, 387.90 s,
39 scenes / 8 chapters). DNA v6 remains the vertical-reel role model. Match
the fixed cut's contract: one guiding question; consequence hook; continuous
chapter journey with sub-question + re-hook + hand-off per chapter; **one
scene-specific illustration per scene** (chapter mockups lock identity only —
never crop/flip a handful of chapter images across the whole film); scenes
≤20 s; **no top black bar, HOOK/chapter title, or scene counter** — only the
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

QA flags generic phrases, repeated scene visuals/narration, and a missing
originality declaration. A human still judges whether the contribution is real.

## 8. Final review before export (mandatory)

After QA post passes and before export/publish, one explicit final review —
record `"finalReview": {"reviewer","date","checks":{...}}` in the storyboard
or QA notes, covering: hook answered; science spot-checked against sources;
continuity bible held in extracted keyframes; sync cues hit on the real file;
subtitles verbatim + safe zone; cover safe-zone; audio loudness/voice match;
no generic-pattern flags left unexplained. Export only with no critical/major
findings; minor findings are fixed or explicitly accepted with a reason.
