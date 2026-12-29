# High-Retention Explainer Hooks & Visual Metaphors

## 1. Opening 3-Second Hook Formulas
1. **The Price Paradox**: Show the sticker price (`$29`) next to the hidden unit cost (`$92`), then slam the loss badge (`-$19`).
2. **The Divergence Gap**: Draw two lines starting together in a baseline year (`1995`) before splitting dramatically (`+410%` vs `+12%`).
3. **The Myth Redaction**: Display the conventional wisdom sentence, then sweep a redaction bar or strike-through line across the false word and stamp the real driver above it.
4. **The Scale Shock**: Place a familiar object/metric on the left (`1px` or `$1K`), then pan the camera right as the comparison bar towers across the entire canvas.
5. **The Chokepoint Zoom**: Start on the world map, then zoom 3x into a narrow strait, cable landing, or single bottleneck node where 80% of flow concentrates.

## 2. Translating Abstract Concepts Into Pure-Code Motion
Never put a wall of bullet points on screen. Convert every paragraph into one of these 8 deterministic visual structures:

| Concept Type | Visual Structure in `primitives.js` / `motion.js` |
| --- | --- |
| Cause → Effect / Pipeline | `drawFlowEdge` with animated glowing packets between `drawCard` nodes |
| Before vs. After / A vs. B | Split arena or `drawBarChart` with opposing accent colors |
| Growth / Crash Over Time | `drawLineChart` with area gradient + live tracking tip chip |
| Financial / Market Mechanics | `drawCandlestickChart` + moving average or `drawDonutChart` |
| Geographic / Supply Chain | `drawWorldMap` + `lonLatToXY` + `drawRouteArc` + `drawMapPin` |
| System / Hardware Layers | `drawIsoPrism` 2.5D stack or Three.js exploded vertical layers |
| Software / CLI Workflow | `drawWindowChrome` with typewriter code/terminal & cursor zoom |
| Probability / Compounding | Deterministic `createRng` 120-dot simulation sorting into buckets |

## 3. Science Hooks (1–3s; reel 120–180s default, Shorts 35–55s on order)
See `production-modes.md` §2 for the full contract. Science-specific forms:
- **Paradox**: organ/system behaves opposite to intuition ("Gan không đau…").
- **Myth correction**: common belief on screen, false word struck, mechanism shown.
- **Consequence first**: end state (edema, stone, metastasis) then rewind the causal chain.
- **Scale made physical**: sourced number as a physical object/bar, never a bare stat slide.
Hook promise = title = conclusion payoff. Banned: greetings, "Bạn có biết…",
"Hãy cùng khám phá", shock/secret/miracle wording, promises beyond evidence.
The hook forms are identical across duration bands; what changes with length
is how long the payoff may be deferred (§5) — a 120–180 s reel earns its
length with progression beats, never by stretching a 45 s script.

## 4. The 1–2 second hook test (run before TTS, on the storyboard)

The feed decision happens on the first frame and first spoken line, so test
exactly that slice — not the whole opening scene:

1. **Muted first frame**: subject + question/title + one label + first
   subtitle cue visible at once, legible at phone size in the safe zone.
   If a muted viewer cannot say what organ/system/structure this is about,
   the frame fails regardless of narration.
2. **First sentence carries the tension**: the paradox/question/consequence
   lands inside the first spoken sentence, ideally its first half. Working
   heuristic (craft guidance, not a platform rule): first sentence ≤ ~18
   words, hook text ≤ ~16 words; QA flags longer. No greeting, no context
   preamble, no definition before the tension — plain-first definition
   follows immediately *after* the hook, it does not precede it.
3. **Three-answer check**: after 2 s a viewer can answer — what is this
   about, what is surprising/unresolved, what will I understand by the end?
   Missing any answer = rewrite the hook, not the body.
4. **Promise honesty**: hook wording is answerable by the conclusion with
   only explained ideas, at the strength the evidence supports. If the
   honest answer is weaker than the hook, weaken the hook.
5. Record `hook {text, visual, payoffScene}` plus hook type for analytics
   (`analytics-retention.md` §2) so viewed/swiped can be read per hook type.

## 5. Progression beats & payoff timing by duration band

Retention after the hook is progression: every beat must change what the
viewer knows or expects. A beat = one causal step, one contrast, or one
answered sub-question that raises the next. Filler transitions ("Điều thú
vị là…", "Không chỉ vậy mà còn…") are not beats; QA counts repeated filler.

| Band | Structure | Re-hook cadence | Payoff timing |
|---|---|---|---|
| Shorts 35–55 s (ordered only) | Hook → 3–5 beats → payoff | Every beat is a turn; no recap | Final ~15%; one partial reveal by midpoint |
| Reel 56–119 s | Hook → 5–8 beats → payoff | Sub-question every ~20 s | Partial payoff by ~60%, full payoff final ~15% |
| **Reel 120–180 s (default)** | Hook → setup → escalation beats → synthesis + closing comment question | New sub-question/contrast every ~20–30 s; midpoint turn (scale change, complication, or partial answer) | Partial payoff at midpoint, full payoff in final ~10–15%, then one closing comment question — never payoff-then-padding |
| Long-form 300–480 s | Hook → roadmap → chapters → synthesis | Re-hook per chapter (`production-modes.md` §2–3) | Chapter payoffs throughout; synthesis answers the hook |

Timing rules (craft heuristics, labelled as such — not algorithm facts):

- The payoff scene declared in `hook.payoffScene` must exist, sit in the
  final stretch for reel/Shorts, and actually contain the hook's key terms;
  QA flags a missing/out-of-range payoff scene, a payoff with no hook-term
  overlap, and a payoff that ends before the video's midpoint (everything
  after it has no reason to be watched).
- If the honest payoff needs >180 s of mechanism, split the series or
  promote to long-form — never defer the payoff past the format, never
  speed the voice, never pad beats to fill the band.
- End drop starting before the payoff timestamp in analytics
  (`analytics-retention.md` §4) is the evidence that payoff timing or
  mid-video progression — not the hook — needs the next change.

## 6. Anti-repetition across a series

Within-video anti-generic checks (`production-modes.md` §7) are not enough:
a series can pass every single-video check and still feel mass-produced.

- **Rotate hook type** across consecutive episodes (paradox → consequence →
  myth → scale); never three same-type openings in a row. Log hook type per
  video so rotation is checkable, not remembered.
- **Rotate opening visual grammar**: scale of first shot (organ → cell →
  molecule), camera move, and where the label sits — same continuity bible,
  different first frame. A viewer scrolling the grid should not see the same
  composition with the title swapped.
- **Rotate analogy domain** (factory, city, battlefield, kitchen…) and
  payoff shape (mechanism reveal, contrast verdict, scale punchline);
  an analogy reused across episodes must be re-grounded in the new
  mechanism, not copy-pasted.
- **Vary sentence skeletons**: if episode scripts share opening/transition/
  closing sentence frames with nouns replaced, rewrite — QA flags repeated
  filler and near-duplicate scenes within a video; series-level skeleton
  checks are a human review against the last 3–5 scripts.
- Repetition that *teaches* is exempt: locked terminology ("bạch cầu trung
  tính"), plain-first glosses, funnel CTA wording, and safety lines stay
  verbatim on purpose.
