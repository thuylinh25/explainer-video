#!/usr/bin/env node
/**
 * explainer-video · core/qa/science-qa.mjs
 * Scientific & Educational QA CLI — pre-generation and post-generation gates.
 *
 * Pre-generation (script/storyboard, before rendering):
 *   node core/qa/science-qa.mjs pre --storyboard storyboard.json --out qa-report.md
 *   node core/qa/science-qa.mjs pre --script narration.txt --out qa-report.md
 *
 * Post-generation (actual video + subtitles + keyframes):
 *   node core/qa/science-qa.mjs post --storyboard storyboard.json \
 *     --video out/final.mp4 --srt out/captions.srt --keyframes-dir out/qa-frames \
 *     --out qa-report.md --json qa-report.json
 *
 * Storyboard JSON: { title, learningObjectives[], references[],
 *   scenes: [{ title, start, end, narration, visual, labels[],
 *              introduces[], uses[], transition, references[] }] }
 *
 * Exit code: 0 = gate approved/conditional, 2 = gate blocked
 * (critical/major issues), 1 = usage/IO error. Use --no-fail to always exit 0.
 * The report never claims the video was inspected unless keyframes were
 * actually extracted from the video file (or provided via --keyframes-dir).
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { normalizeStoryboard, scriptToScenes, parseSrt, reviewStoryboard } from "./review.mjs";
import { renderVietnameseReport } from "./report.mjs";

export function printQaHelp() {
  console.log(`
  ◆ explainer-video qa — Scientific & Educational QA gate

  PRE-GENERATION (before render):
    node core/qa/science-qa.mjs pre --storyboard storyboard.json [--out report.md] [--json report.json]
    node core/qa/science-qa.mjs pre --script narration.txt [--out report.md]

  POST-GENERATION (after render, inspects the real video):
    node core/qa/science-qa.mjs post --storyboard storyboard.json --video out/final.mp4 \\
      [--srt out/captions.srt] [--keyframes-dir out/qa-frames] [--out report.md] [--json report.json]

  OPTIONS:
    --storyboard <file.json>  Storyboard with scenes (narration/visual/labels/timing)
    --script <file.txt>       Plain narration script (paragraphs become scenes)
    --video <file.mp4>        Rendered video (post): ffprobe + keyframe extraction
    --srt <file.srt>          Subtitles to compare against the script (post)
    --keyframes-dir <dir>     Where to extract/inspect keyframes (post)
    --max-scene-seconds <n>   Max seconds per illustration (default 20; 0 disables)
    --mode <reel|shorts|long-form> Production mode gate: reel 56-180s (default
                              target 120-180s), Shorts 35-55s, long-form 300-480s
                              (or declare "mode" in storyboard.json)
    --out <file.md>           Vietnamese QA report path (default: stdout)
    --json <file.json>        Machine-readable QA result path
    --no-fail                 Exit 0 even when the quality gate is blocked
`);
}

function getOpt(args, flag, def = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : def;
}

function probeVideo(videoPath) {
  const res = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration,size:stream=codec_type,width,height,r_frame_rate",
     "-of", "json", videoPath],
    { encoding: "utf-8" }
  );
  if (res.status !== 0) return null;
  try {
    const data = JSON.parse(res.stdout);
    const v = (data.streams || []).find((s) => s.codec_type === "video") || {};
    return {
      durationSec: Number(data.format?.duration) || null,
      sizeBytes: Number(data.format?.size) || null,
      width: v.width || null,
      height: v.height || null,
    };
  } catch {
    return null;
  }
}

function extractKeyframes(videoPath, dir, times) {
  fs.mkdirSync(dir, { recursive: true });
  const frames = [];
  times.forEach((t, i) => {
    const out = path.join(dir, `keyframe-${String(i + 1).padStart(2, "0")}-${t.toFixed(1)}s.png`);
    const res = spawnSync(
      "ffmpeg",
      ["-y", "-v", "error", "-ss", String(t), "-i", videoPath, "-frames:v", "1", out],
      { encoding: "utf-8" }
    );
    if (res.status === 0 && fs.existsSync(out) && fs.statSync(out).size > 0) frames.push(out);
  });
  return frames;
}

export async function runScienceQa(argv) {
  const phase = argv[0] === "post" ? "post" : argv[0] === "pre" ? "pre" : null;
  if (!phase || argv.includes("--help") || argv.includes("-h")) {
    printQaHelp();
    return { exitCode: phase ? 0 : 1 };
  }
  const args = argv.slice(1);
  const storyboardPath = getOpt(args, "--storyboard");
  const scriptPath = getOpt(args, "--script");
  const videoPath = getOpt(args, "--video");
  const srtPath = getOpt(args, "--srt");
  const outPath = getOpt(args, "--out");
  const jsonPath = getOpt(args, "--json");
  const keyframesDir = getOpt(args, "--keyframes-dir");
  const maxSceneSeconds = Number(getOpt(args, "--max-scene-seconds", "20"));
  const noFail = args.includes("--no-fail");
  const mode = getOpt(args, "--mode");

  let board;
  if (storyboardPath) {
    board = normalizeStoryboard(JSON.parse(fs.readFileSync(storyboardPath, "utf-8")));
  } else if (scriptPath) {
    board = scriptToScenes(fs.readFileSync(scriptPath, "utf-8"));
  } else {
    console.error("science-qa: cần --storyboard <file.json> hoặc --script <file.txt>");
    printQaHelp();
    return { exitCode: 1 };
  }
  // A script may accompany a storyboard to cross-check narration text.
  if (storyboardPath && scriptPath && !board.scenes.some((s) => s.narration)) {
    const fromScript = scriptToScenes(fs.readFileSync(scriptPath, "utf-8"));
    board.scenes = board.scenes.map((s, i) => ({ ...s, narration: fromScript.scenes[i]?.narration || s.narration }));
  }

  const subtitleCues = srtPath ? parseSrt(fs.readFileSync(srtPath, "utf-8")) : null;

  let videoMeta = null;
  let keyframes = [];
  let videoInspected = false;
  const scopeParts = ["kịch bản/storyboard"];
  if (subtitleCues) scopeParts.push("phụ đề SRT");
  if (phase === "post" && videoPath) {
    if (!fs.existsSync(videoPath)) {
      console.error(`science-qa: không thấy file video ${videoPath}`);
      return { exitCode: 1 };
    }
    videoMeta = probeVideo(videoPath);
    if (videoMeta) scopeParts.push("ffprobe file video");
    const dir = keyframesDir || path.join(path.dirname(path.resolve(videoPath)), "qa-keyframes");
    const sceneTimes = board.scenes
      .filter((s) => s.start != null)
      .map((s) => (s.end != null ? (s.start + s.end) / 2 : s.start + 1));
    const times = sceneTimes.length
      ? sceneTimes
      : videoMeta?.durationSec
        ? Array.from({ length: 8 }, (_, i) => (videoMeta.durationSec * (i + 0.5)) / 8)
        : [];
    if (times.length) {
      keyframes = extractKeyframes(videoPath, dir, times);
      videoInspected = keyframes.length > 0;
      if (videoInspected) scopeParts.push(`${keyframes.length} khung hình trích từ video thật`);
    }
  } else if (phase === "post" && keyframesDir && fs.existsSync(keyframesDir)) {
    keyframes = fs.readdirSync(keyframesDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => path.join(keyframesDir, f));
    videoInspected = keyframes.length > 0;
    if (videoInspected) scopeParts.push(`${keyframes.length} khung hình được cung cấp`);
  }

  const result = reviewStoryboard(board, {
    phase,
    mode,
    maxSceneSeconds: Number.isFinite(maxSceneSeconds) ? maxSceneSeconds : 20,
    subtitleCues,
    videoMeta,
    videoInspected,
    inspectionScope: scopeParts.join(" + "),
  });

  const report = renderVietnameseReport(result, { videoPath, keyframes });
  if (outPath) {
    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, report);
    console.log(`  ◆ QA report: ${outPath}`);
  } else {
    console.log(report);
  }
  if (jsonPath) {
    fs.mkdirSync(path.dirname(path.resolve(jsonPath)), { recursive: true });
    fs.writeFileSync(jsonPath, JSON.stringify({ ...result, videoMeta, keyframes }, null, 2));
    console.log(`  ◆ QA JSON: ${jsonPath}`);
  }
  console.log(
    `  ◆ Gate: ${result.gate.toUpperCase()} · ${result.counts.critical} critical / ${result.counts.major} major / ${result.counts.minor} minor · domains: ${result.domains.map((d) => d.id).join(", ") || "none"}`
  );
  return { exitCode: result.gate === "blocked" && !noFail ? 2 : 0, result, report };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runScienceQa(process.argv.slice(2))
    .then(({ exitCode }) => process.exit(exitCode))
    .catch((err) => {
      console.error("science-qa error:", err.message || err);
      process.exit(1);
    });
}
