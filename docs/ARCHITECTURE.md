# Technical Architecture (`ARCHITECTURE.md`)

`explainer-video` renders deterministic, broadcast-ready 1080p MP4 explainer videos and 60fps interactive web previews directly from pure code (`HTML5 + HiDPI Canvas + SVG + Three.js`), with **$0 image/video generation API costs**.

```text
Script / Topic / Audio
   │
   ├──► 1. Scene HTML (`window.seekTo(t)` via `ExplainerStage`)
   │       ├─ Dual-aspect layout (`16:9` 1920×1080 & `9:16` 1080×1920)
   │       ├─ Virtual camera (`pan`, `zoom`, `rotate`, `shake`)
   │       └─ Automatic screen-space text registry (`__EXPLAINER_READCHECK__`)
   │
   ├──► 2. Visual QA Gate (`core/render/readcheck.mjs`)
   │       ├─ Frame boundary check & pairwise text collision IoU
   │       └─ Pixel luminance & frame-to-frame motion delta verification
   │
   ├──► 3. Audio & Speech Pipeline (`core/audio/`)
   │       ├─ `tts_align.py`: Neural `edge-tts` + word boundaries (`.srt` + `captions.json`) + offline fallback
   │       ├─ `synth_audio.py`: 14 procedural Foley SFX + 6 ambient BGM beds (48kHz stereo NumPy/SciPy)
   │       └─ `mix_master.py`: Sidechain voice ducking (-9 dB) + FFmpeg EBU R128 (`-14 LUFS`)
   │
   ├──► 4. Deterministic Frame Capture (`core/render/render-video.mjs`)
   │       └─ Headless Chrome (`playwright-core`) `seekTo(i / fps)` ──► FFmpeg H.264 MP4 + Animated WebP + Poster
   │
   └──► 5. Scientific & Educational QA (`core/qa/`)
           ├─ Pre-generation gate: script/storyboard review before render
           ├─ Post-generation gate: ffprobe + keyframe extraction from the real MP4,
           │  subtitle-vs-script alignment, scene-timing verification
           └─ Vietnamese QA report + JSON; blocked gate exits 2
```

## Scientific & Educational QA (`core/qa/`)

Integrated into the single `explainer-video` skill — not a separate skill.
Priorities rank **equal**: scientific accuracy = plain comprehensibility =
hook/pacing/curiosity retention, never via misleading clickbait.

- `domains.mjs` — detects medicine, human anatomy, biology, genetics,
  physics, chemistry, astronomy and Earth science; lists authoritative
  source *venues* to consult per domain. Venues are not citations; claims
  are verified only against real retrieved sources recorded as references.
  Citations are never fabricated.
- `review.mjs` — deterministic, zero-dependency review engine: unsupported
  or absolute claims, medical-safety flags, undefined terminology, broken
  cause-effect chains, concept-used-before-introduced, scene continuity and
  repetition, visual-vs-narration alignment (named structures must be shown
  and labeled), illustration duration ≤20s, educational load, hook quality,
  jargon density, clickbait patterns and unanswered opening questions.
  Six heuristic dimension scores (scientific accuracy, logical consistency,
  content continuity, visual accuracy, narration alignment, educational
  quality) — heuristics only, never proof of correctness. Any critical/major
  finding blocks automatic approval.
- `report.mjs` — Vietnamese QA report: overall assessment, category scores,
  scientific/logic/continuity/visual/educational findings, required
  corrections, recorded references, publication recommendation. Every issue
  carries scene/timestamp, category, severity, explanation, scientific
  correction, suggested replacement and a ready-to-use Muse revision prompt.
- `science-qa.mjs` — CLI (`pre` / `post`, also `explainer-video qa …` and
  `npm run qa`). Post mode ffprobes the real video and extracts keyframes at
  scene midpoints; the report states its actual inspection scope and never
  claims video inspection when only script/storyboard/subtitles were seen.

Workflow: storyboard (full duration, ≤20s per illustration) → `qa pre` →
fix blocked findings → author scenes → dual-aspect readcheck → render →
`qa post` on the final MP4 + SRT → inspect extracted keyframes at real
viewing size → deliver with the QA verdict. Playbook:
`skills/explainer-video/references/scientific-qa.md`.

---

## Deterministic Time Contract

Every explainer scene or style demo is a standard ES-module HTML document using `ExplainerStage`:

```js
import { ExplainerStage } from "/core/runtime/stage.js";

const stage = new ExplainerStage({
  id: "my-explainer",
  title: "How Vector Databases Work",
  duration: 15,
  fps: 30,
  bgm: "bento_warm",
  narration: "Optional narration script for automatic TTS and subtitle alignment.",
  chapters: [{ title: "01 · Embeddings", start: 0, end: 5 }],
  captions: [{ start: 0.2, end: 4.8, text: "Every sentence becomes a point in high-dimensional space." }],
  events: [{ t: 0.3, sfx: "whoosh" }, { t: 2.1, sfx: "pop" }],
});

stage.start((t, st) => {
  // Draw pure function of `t` (in seconds). Never use Math.random() or Date.now()!
});
```

### Why `render(t)` Beats Real-Time Screen Recording
Real-time screen recording drops frames whenever CPU/GPU load spikes and drifts out of sync with voiceovers. By stepping `window.seekTo(frame / fps)` deterministically in headless Chrome, even heavy 3D Three.js or 500-particle simulations render at a **rock-solid, tear-free 30fps or 60fps** regardless of machine load.

---

## Core CLI Commands

```bash
# 1. Start local live preview server (with interactive scrub bar & 16:9 <-> 9:16 switcher)
npm run serve

# 2. Run automated dual-aspect Readcheck QA on a style or custom HTML
node core/render/readcheck.mjs vox-halftone --aspect both

# 3. Build a complete voiced, Foley-scored, -14 LUFS MP4 + WebP preview in one command
node core/build-film.mjs vox-halftone --out out/vox-demo.mp4 --webp out/vox.webp --poster out/vox-poster.webp

# 4. Run the full repository test & QA suite
npm test

# 5. Scientific & Educational QA gates (science/education videos)
node core/qa/science-qa.mjs pre --storyboard storyboard.json --out qa-pre.md
node core/qa/science-qa.mjs post --storyboard storyboard.json --video out/final.mp4 --srt out/captions.srt --out qa-post.md
npm run test:qa
```
