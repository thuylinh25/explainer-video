# Publish quality gate — original export only, executable block (Linh, 2027-01-02)

Executable gate: `skills/explainer-video/scripts/publish-quality-gate.mjs`
(tests: `publish-quality-gate.test.mjs`, `npm run test:publish-gate`;
CLI shortcut: `npm run qa:publish -- ...`). No new dependencies; shells out
to `ffprobe`/`ffmpeg`. This document is the root-cause analysis, the check
catalogue, the updated export/publish workflow, calibration data and the
validation record. The one-paragraph mandatory rule lives in `SKILL.md`
("Executable publish quality gate") and `AGENTS.md` guardrail 24.

## Root cause analysis — why 20 of the first 26 videos were blurry

Linh's discovery (2027-01-02): 20 of the first 26 YouTube Shorts/videos were
blurry because **compressed video versions were used instead of the original
high-quality exports**; after switching to higher-quality downloads/exports,
channel performance improved significantly. The 2026-12-30 sharpness audit
measured the same chain from the file side (20/26 published soft; long-form
only 0.47–1.01 Mbps). The compression chain had several links, any one of
which silently replaced the original:

1. **Self-imposed encode caps** — `maxrate 950k` + ≤85 MB file caps
   (`upload85`/`upload70` derivatives) turned 1080p masters into
   ~0.8–1.1 Mbps publish files.
2. **Preview files uploaded as finals** — browser input size limits led to
   `preview720` files (1280×720, ~0.33–0.64 Mbps) being scheduled/published
   for Kidney Ep1–Ep3; one re-upload even confirmed a preview720 file as
   "final" when the browser asked.
3. **Compressed platform/browser downloads treated as sources** — a
   downloaded copy is a recompressed rendition, not the original export;
   re-publishing or re-encoding from it compounds the loss.
4. **Prose-only QA** — the HD standard (native 1080p, 30/60 fps,
   6–8 Mbps long / 4–6 Mbps reel, ffprobe the exact upload file) existed in
   the skill from 2026-12-30, but nothing executable measured the exact file
   and blocked the upload; audits reported "pass" on files that were
   preview720/upload95, and blur was caught by Linh on her phone instead.
5. **No approval record** — uploads could proceed without an explicit,
   recorded human approval tied to the exact file that passed QA.

Fix principle: **always prioritize the original high-quality export**; a
compressed preview is never a publish asset and never a source. If only a
compressed copy exists, STOP and report — do not upscale it and claim the
original detail was restored (upscaling invents pixels, not detail).

## Updated export + publishing workflow

1. **Export the original once, at HD spec** — native 1080×1920 (Shorts/reel)
   or 1920×1080 (long), 30 or 60 fps (30 default, consistent, no fake fps
   upscale), H.264 + AAC, one encode from source frames at ≈4–6 Mbps reel /
   ≈6–8 Mbps long. Keep this original; it is the only publish/source asset.
   Review previews are separate, clearly named `preview`, and never upload.
2. **Select the publish file = the original export.** If a platform/browser
   size cap forces a smaller upload file, compress **still at 1080p** at the
   highest bitrate the cap allows and expect the gate to judge it honestly —
   under-floor bitrate blocks; find another upload path or report to Linh
   instead of silently shipping soft video.
3. **Run the gate on the exact upload file**, with the original as source:
   ```bash
   node skills/explainer-video/scripts/publish-quality-gate.mjs \
     --file <exact-upload-file.mp4> --source <original-export.mp4> \
     --kind shorts|reel|long --approve "<approver>"
   # or: npm run qa:publish -- --file ... --source ... --kind reel --approve "..."
   ```
   `--check-only` produces the report without approval and prints
   `NOT APPROVED FOR UPLOAD`. Optional `--report-dir <dir>`,
   `--config <json>`, `--approval-file <path>`, `--no-scene-scan`.
4. **Exit code decides**: `0` PUBLISH ALLOWED · `2` BLOCKED (critical
   failure — re-export from the original, never transcode/upscale the
   compressed copy) · `3` awaiting human approval / check-only ·
   `1` usage/IO error. WARN does not block but must be read; the visual
   report (HTML + JSON + contact sheet) is reviewed before uploading.
5. **Human approval token is mandatory.** `--approve "<name>"`, an
   `--approval-file`, or a sibling `<file>.approval.json`
   (`{"approver": "..."}`) records who approved this exact file. Linh's
   explicit order for a specific reel/video counts as approval, recorded as
   `--approve "Linh (ordered YYYY-MM-DD)"` — her standing reel autonomy is
   preserved, but there is no silent auto-upload path. Long-form still
   requires Linh's approval of the full cut before the token is issued.
6. **Upload with the complete package** (cover in the same task, title,
   description, chapters, tags, playlist, EN SRT, Related, pin) and verify
   on the real platform grid + HD playback after publishing, per existing
   rules. Already-published blurry videos stay as-is (≥100-view rule);
   the gate governs files about to be published.

## Implemented checks (counted PASS/WARN/FAIL with measured values)

| Check | Critical FAIL when | Notes |
|---|---|---|
| Filename guard | basename matches `preview\|720\|upload85\|upload70\|draft\|lowres\|low-res\|compressed` | compressed preview never publishes |
| Resolution | below kind target (shorts/reel 1080×1920, long 1920×1080) | above target = WARN (verify not upscale) |
| No upscale vs source | final dimensions exceed source | upscaling ≠ restored detail |
| Video codec | not H.264 (configurable) | |
| Frame rate | not 30/60 fps (±0.6) | 24 fps legacy exports fail; override only via config with reason recorded |
| Video bitrate floor | shorts/reel < 4 Mbps, long < 6 Mbps | WARN within 12.5% above floor |
| Bits/pixel/frame | reel < 0.060, long < 0.090 | compression-density floor |
| Duration | shorts > 180 s | reel > 180 s = WARN (under-3-min format) |
| Audio stream | missing | non-AAC = WARN |
| Audio vs video duration | diff > 0.5 s | loudnorm tail-truncation lesson; WARN > 0.25 s |
| Final vs source bitrate | < 25% of source (WARN < 50%) | source > 20 Mbps raw master: absolute floor governs |
| Final vs source duration | — | WARN if diff > 1 s |
| Black frames | black segment > 0.5 s | `blackdetect` full decode |
| Frozen frames | — | WARN freeze ≥ 3 s (`freezedetect`) |
| Blurry frames | median Laplacian variance < 100 (WARN < 160) | sampled frames + transition-adjacent (+0.42 s after scene cuts) |
| Blockiness | median 8×8 boundary ratio > 1.60 (WARN > 1.35) | |
| Subtitle band | — | WARN if median band edge density < 0.004 (subtitles missing/unreadable proxy) |
| Subtitle safe-x (vertical) | — | WARN if median edge density right of x=880 > 0.020 |
| SSIM/PSNR vs source | SSIM < 0.90 or PSNR < 32 dB (WARN < 0.95 / < 38 dB) | 8 s sampled segment, same dimensions only; uncomputable = WARN with reason, never faked |
| Human approval | no approval token (exit 3) | `--check-only` never allows upload |

Frame sampling: `clamp(round(duration/15), 5, 12)` evenly spaced frames plus
up to 6 transition-adjacent frames at +0.42 s after scene cuts
(`select='gt(scene,0.4)'`, disable with `--no-scene-scan`). One decode pass
runs blackdetect + freezedetect + scene scan together.

**Visual quality report** (default `<file-dir>/quality-report-<name>/`,
override `--report-dir`): `quality-report.html` (self-contained, embedded
contact sheet), `quality-report.json` (probe data, every check with measured
value + threshold, per-frame metrics, config, verdict, approver),
`contact-sheet.jpg` + `frame-NN.jpg` thumbnails of every sampled frame.

**Config**: defaults in the script (`DEFAULT_CONFIG`); `--config <json>`
deep-merges per-kind thresholds, e.g.
`{"kinds":{"shorts":{"bitrateFloorBps":4000000}},"allowedFps":[30,60]}`.
YouTube Shorts requirements as configured: 1080×1920, 9:16, ≤180 s,
H.264/AAC, 30/60 fps, ≥4 Mbps. Any override that relaxes a floor must be
recorded with its reason in the publish report — the JSON report embeds the
effective config.

## Calibration (measured 2027-01-02, real workspace files)

Laplacian variance / blockiness / subtitle-band edge density on native-res
grayscale frames, 4–5 samples per file:

| File | Spec | Laplacian median | Blockiness | Band edge |
|---|---|---|---|---|
| Cancer Ep4 funnel reel (HQ) | 1080×1920, 5.28 Mbps | 187 | 0.97–1.19 | 0.012–0.026 |
| Group-C HQ reel h-pylori | 1080×1920, 3.39 Mbps, 24 fps | 758 | 0.98–1.06 | 0.028–0.047 |
| Liver Ep1 preview720 | 1280×720, 0.48 Mbps | 657 | 1.00–1.27 | 0.026–0.056 |
| Liver Ep1 upload95 | 1920×1080, 0.82 Mbps | 424 | 0.95–1.22 | 0.014–0.031 |

Honest reading: absolute Laplacian is **content-dependent** — small label/
subtitle text inflates it, so the blurry preview720 scores higher than the
sharp funnel reel. The sharpness check therefore only blocks gross blur
(median < 100) and warns below 160; **resolution + bitrate/bpp floors +
filename guard + source comparison are the primary anti-compression
criteria**, and they block preview720/upload95 decisively (below).
Blockiness stayed 0.95–1.27 on every real file including blurry ones, so
WARN/FAIL sit above that band (1.35/1.60) as artifact tripwires, not as
proof of quality. Subtitle-band density measured 0.012–0.056 on real files;
the 0.004 WARN floor flags a missing/unreadable subtitle band. Right-edge
(x>880) density reached 0.016 from illustration edges alone, so it is
WARN-only above 0.020. OCR: `tesseract` is **not installed** on this
machine — the gate reports that and requires the human frame check; it never
claims OCR passed.

## Validation results

Unit + integration tests (`npm run test:publish-gate`, 9 tests): filename
guard, probe evaluation (HD pass; low-res/24 fps/low-bitrate fail; upload95
long bitrate fail; Shorts duration fail vs reel warn), upscale +
source-collapse critical, verdict/approval/check-only exit codes, config
merge, Laplacian sharp-vs-blurred synthetic frames, CLI integration on
synthetic ffmpeg videos (sharp 1080×1920 passes with approval, exit 3
without; preview-named, 540×960 low-res and blurred files exit 2).
Synthetic testsrc2 compresses far below real-content bitrate, so the pass
case relaxes only the bitrate floors via documented config; every other
check runs for real.

Real-file gate runs (2027-01-02, `--check-only` so approval state does not
mask quality verdicts):

- **HQ reel** `cancer-ep4-funnel-reel.mp4` (1080×1920, 30 fps, 5.28 Mbps):
  **PASS 15 / WARN 0 / FAIL 0**, Laplacian median 223.8 over 7 frames,
  blockiness 0.986, band edge 0.0205, right-edge 0.0039 — quality passes;
  exit 3 only because check-only carries no approval token.
- **preview720** `liver-ep1-preview720-v1.mp4` as long: **BLOCKED exit 2,
  PASS 10 / WARN 0 / FAIL 4** — filename guard, resolution 1280×720,
  bitrate 0.48 Mbps and bpp 0.017 all FAIL (Laplacian median 563 passes:
  content-dependent, see calibration).
- **upload95** `liver-ep1-upload95-v1.mp4` vs source final (5.40 Mbps) as
  long: **BLOCKED exit 2, PASS 14 / WARN 1 / FAIL 3** — bitrate 0.82 Mbps
  < 6 Mbps floor FAIL, bpp 0.013 FAIL, final/source bitrate 15% FAIL,
  SSIM 0.9583 / PSNR 37.8 dB WARN. Honest consequence: upload95-style files
  no longer pass for publishing; a still-1080p cap-compressed file must
  either meet the floor or be reported to Linh as a known-soft exception
  she explicitly approves — the gate will not silently pass it.

(Exact measured lines from the validation runs are reproduced in the
2027-01-02 delivery report; re-run the three commands above to regenerate.)

## Modified files (2027-01-02)

- `skills/explainer-video/scripts/publish-quality-gate.mjs` (new) — gate CLI
- `skills/explainer-video/scripts/publish-quality-gate.test.mjs` (new) — tests
- `skills/explainer-video/references/publish-quality-gate.md` (new) — this doc
- `skills/explainer-video/SKILL.md` — mandatory gate bullet after HD export
- `skills/explainer-video/references/sciencepedia-lessons.md` — 02/01/2027 lesson
- `AGENTS.md` — guardrail 24
- `package.json` — `qa:publish` + `test:publish-gate` scripts

Existing functionality preserved: no renderer, QA CLI, thumbnail or test
scripts changed; `test:qa`/`test:thumbnails` untouched.
