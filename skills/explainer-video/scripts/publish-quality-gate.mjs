#!/usr/bin/env node
/**
 * publish-quality-gate.mjs — executable publish-blocking quality gate.
 *
 * Root cause it exists for (Sciencepedia, 2026-12-30 audit + Linh 2027-01-02):
 * 20 of the first 26 published videos were blurry because compressed copies
 * (maxrate 950k caps, upload85/upload70, preview720 uploads, platform/browser
 * size-capped downloads) were published instead of the original high-quality
 * exports, and the HD rules existed only as prose — nothing executable
 * measured the exact upload file and blocked the upload. This gate measures
 * the exact file with ffprobe/ffmpeg, compares it with the source original
 * when given, samples frames for sharpness/subtitle-band/artifact checks,
 * writes an HTML+JSON visual report with a contact sheet, and blocks
 * publishing (non-zero exit) on any critical failure or missing human
 * approval. It never upscales and never claims detail was restored.
 *
 * Usage:
 *   node publish-quality-gate.mjs --file <final.mp4> [--source <original.mp4>]
 *     [--kind shorts|reel|long] [--report-dir <dir>] [--config <json>]
 *     [--approve "<approver>"] [--approval-file <path>] [--check-only]
 *
 * Exit codes: 0 = PUBLISH ALLOWED (all critical checks pass + approval),
 * 2 = BLOCKED (critical quality failure), 3 = checks pass but NOT APPROVED
 * (no approval token, or --check-only), 1 = usage/IO error.
 *
 * Human approval: an explicit token is required — --approve "<name>",
 * --approval-file, or a sibling <file>.approval.json {"approver": "..."}.
 * Linh's explicit order for a specific reel/video counts as approval and is
 * recorded as approver="Linh (ordered YYYY-MM-DD)"; long-form still needs
 * Linh's full-cut approval. There is no silent auto-upload path.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_CONFIG = {
  kinds: {
    shorts: { width: 1080, height: 1920, maxDurationSec: 180, durationOver: 'fail',
              bitrateFloorBps: 4_000_000, bitrateWarnBps: 4_500_000, bppFloor: 0.060 },
    reel:   { width: 1080, height: 1920, maxDurationSec: 180, durationOver: 'warn',
              bitrateFloorBps: 4_000_000, bitrateWarnBps: 4_500_000, bppFloor: 0.060 },
    long:   { width: 1920, height: 1080, maxDurationSec: null, durationOver: 'warn',
              bitrateFloorBps: 6_000_000, bitrateWarnBps: 6_750_000, bppFloor: 0.090 },
  },
  allowedFps: [30, 60],
  fpsTolerance: 0.6,
  videoCodec: 'h264',
  audioCodec: 'aac',
  audioVideoDiffWarnSec: 0.25,
  audioVideoDiffFailSec: 0.5,
  // Calibrated 2027-01-02 on real workspace files (Laplacian variance of
  // native-res grayscale frames, 4-5 samples each): HQ funnel reel
  // 5.28 Mbps median 187; group-C HQ reel 3.39 Mbps median 758;
  // preview720 0.48 Mbps median 657; upload95 long 0.82 Mbps median 424.
  // Absolute Laplacian is content-dependent (small label text inflates it),
  // so it only blocks gross blur; resolution + bitrate floors are the
  // primary anti-compression criteria. See references/publish-quality-gate.md.
  sharpnessMedianFail: 100,
  sharpnessMedianWarn: 160,
  // Block-boundary discontinuity ratio, same calibration set: 0.95-1.27 for
  // every real file incl. the blurry ones, so thresholds sit above that band.
  blockinessWarn: 1.35,
  blockinessFail: 1.60,
  subtitleBandEdgeMin: 0.004,   // real files measured 0.012-0.056 median band edge density
  rightEdgeWarn: 0.020,         // vertical: text must end x<=880; illustration edges reached 0.016
  sourceBitrateRatioWarn: 0.50,
  sourceBitrateRatioFail: 0.25,
  rawMasterBps: 20_000_000,     // above this, absolute floor governs instead of ratio
  ssimWarn: 0.95,
  ssimFail: 0.90,
  psnrWarnDb: 38,
  psnrFailDb: 32,
  blackFrameFailSec: 0.5,
  freezeWarnSec: 3,
  sampleCount: null,            // null = auto: clamp(round(duration/15),5,12)
  sceneScan: true,
  compareSeconds: 8,
};

const PREVIEW_NAME = /(preview|720|upload85|upload70|draft|lowres|low-res|compressed)/i;

export function filenameGuard(file) {
  const name = basename(file);
  return PREVIEW_NAME.test(name)
    ? { status: 'FAIL', measured: name, detail: 'compressed-preview filename — never a publish asset; re-export from the original' }
    : { status: 'PASS', measured: name, detail: 'no preview/compressed marker in filename' };
}

export function mergeConfig(base, override) {
  if (!override) return structuredClone(base);
  const out = structuredClone(base);
  for (const [k, v] of Object.entries(override)) {
    if (k === 'kinds' && v && typeof v === 'object') {
      for (const [kind, kv] of Object.entries(v)) out.kinds[kind] = { ...(out.kinds[kind] || {}), ...kv };
    } else out[k] = v;
  }
  return out;
}

export function parseArgs(argv) {
  const args = { kind: 'shorts' };
  const valueFlags = { '--file': 'file', '--source': 'source', '--kind': 'kind',
    '--report-dir': 'reportDir', '--config': 'config', '--approve': 'approve',
    '--approval-file': 'approvalFile' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check-only') args.checkOnly = true;
    else if (a === '--no-scene-scan') args.noSceneScan = true;
    else if (valueFlags[a]) {
      if (i + 1 >= argv.length) throw new Error(`missing value for ${a}`);
      args[valueFlags[a]] = argv[++i];
    } else throw new Error(`unknown argument: ${a}`);
  }
  if (!args.file) throw new Error('--file <final.mp4> is required');
  if (!['shorts', 'reel', 'long'].includes(args.kind)) throw new Error(`--kind must be shorts|reel|long, got ${args.kind}`);
  return args;
}

/** Laplacian variance of a grayscale frame (higher = sharper). */
export function laplacianVariance(gray, w, h) {
  let n = 0, s = 0, s2 = 0;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const v = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
      n++; s += v; s2 += v * v;
    }
  }
  if (!n) return 0;
  const m = s / n;
  return s2 / n - m * m;
}

/** 8x8 block-boundary discontinuity ratio (~1 = no visible blocking). */
export function blockiness(gray, w, h) {
  let b = 0, bn = 0, inn = 0, innn = 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 1; x < w; x++) {
      const d = Math.abs(gray[row + x] - gray[row + x - 1]);
      if (x % 8 === 0) { b += d; bn++; } else { inn += d; innn++; }
    }
  }
  const inner = innn ? inn / innn : 0;
  return inner > 0 ? (b / bn) / inner : 1;
}

/** Fraction of strong-edge pixels in a rectangle (subtitle-band analysis). */
export function edgeDensity(gray, w, h, x0, y0, x1, y1) {
  let e = 0, n = 0;
  const xa = Math.max(1, x0), xb = Math.min(w, x1), ya = Math.max(1, y0), yb = Math.min(h, y1);
  for (let y = ya; y < yb; y++) {
    const row = y * w;
    for (let x = xa; x < xb; x++) {
      const i = row + x;
      if (Math.abs(gray[i] - gray[i - 1]) + Math.abs(gray[i] - gray[i - w]) > 60) e++;
      n++;
    }
  }
  return n ? e / n : 0;
}

export const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

function check(id, name, status, measured, threshold, detail) {
  return { id, name, status, measured, threshold, detail };
}

/** Pure probe evaluation — unit-testable without ffmpeg. */
export function evaluateProbe(probe, kind, cfg, sourceProbe = null) {
  const k = cfg.kinds[kind];
  const checks = [];
  const v = probe.video, a = probe.audio;

  if (!v) {
    checks.push(check('video-stream', 'Video stream present', 'FAIL', 'none', '1 video stream', 'no video stream found by ffprobe'));
    return checks;
  }
  const exact = v.width === k.width && v.height === k.height;
  const lower = v.width < k.width || v.height < k.height;
  checks.push(check('resolution', `Resolution (${kind})`,
    exact ? 'PASS' : lower ? 'FAIL' : 'WARN',
    `${v.width}x${v.height}`, `${k.width}x${k.height} native`,
    exact ? 'native target resolution'
      : lower ? 'below native target — compressed/downscaled copy; publish the original export, do not upscale'
      : 'above target resolution — verify this is the intended master, not an upscale'));

  if (sourceProbe?.video) {
    const s = sourceProbe.video;
    const upscaled = v.width > s.width || v.height > s.height;
    checks.push(check('upscale', 'No upscale vs source', upscaled ? 'FAIL' : 'PASS',
      `source ${s.width}x${s.height} -> final ${v.width}x${v.height}`, 'final <= source dimensions',
      upscaled ? 'final is larger than source — upscaling does not restore original detail; blocked'
               : 'final does not exceed source dimensions'));
  }

  checks.push(check('codec', 'Video codec', v.codec === cfg.videoCodec ? 'PASS' : 'FAIL',
    v.codec, cfg.videoCodec, v.codec === cfg.videoCodec ? 'H.264 as configured' : 're-encode once from source frames to H.264'));

  const fpsOk = cfg.allowedFps.some((f) => Math.abs(v.fps - f) <= cfg.fpsTolerance);
  checks.push(check('fps', 'Frame rate', fpsOk ? 'PASS' : 'FAIL',
    `${v.fps.toFixed(2)} fps`, `${cfg.allowedFps.join(' or ')} fps`,
    fpsOk ? 'allowed frame rate (no fake fps upscale)'
          : 'outside HD gate (30/60); re-render at 30/60 or record a config override with reason'));

  const bps = v.bitrateBps;
  checks.push(check('bitrate', 'Video bitrate floor',
    bps < k.bitrateFloorBps ? 'FAIL' : bps < k.bitrateWarnBps ? 'WARN' : 'PASS',
    `${(bps / 1e6).toFixed(2)} Mbps`, `>= ${(k.bitrateFloorBps / 1e6).toFixed(1)} Mbps (warn < ${(k.bitrateWarnBps / 1e6).toFixed(2)})`,
    bps < k.bitrateFloorBps ? 'excessive compression for publish — re-export from original at HD bitrate'
      : bps < k.bitrateWarnBps ? 'above floor but near it; platform recompression may soften detail'
      : 'above HD bitrate floor'));

  const bpp = bps / (v.width * v.height * Math.max(v.fps, 1));
  checks.push(check('bpp', 'Bits per pixel per frame', bpp < k.bppFloor ? 'FAIL' : 'PASS',
    bpp.toFixed(3), `>= ${k.bppFloor}`,
    bpp < k.bppFloor ? 'compression density too high for this resolution/fps' : 'compression density within gate'));

  if (k.maxDurationSec && probe.durationSec > k.maxDurationSec) {
    checks.push(check('duration', `Duration (${kind})`, k.durationOver === 'fail' ? 'FAIL' : 'WARN',
      `${probe.durationSec.toFixed(1)}s`, `<= ${k.maxDurationSec}s`,
      kind === 'shorts' ? 'over the Shorts limit' : 'over the under-3-minute Sciencepedia reel format'));
  } else {
    checks.push(check('duration', `Duration (${kind})`, 'PASS',
      `${probe.durationSec.toFixed(1)}s`, k.maxDurationSec ? `<= ${k.maxDurationSec}s` : 'no limit', 'within configured duration'));
  }

  if (!a) {
    checks.push(check('audio', 'Audio stream present', 'FAIL', 'none', '1 audio stream', 'no audio stream — narration/ambient missing'));
  } else {
    checks.push(check('audio', 'Audio stream present', a.codec === cfg.audioCodec ? 'PASS' : 'WARN',
      `${a.codec} ${(a.bitrateBps / 1000).toFixed(0)} kbps`, cfg.audioCodec,
      a.codec === cfg.audioCodec ? 'AAC audio present' : 'audio present but not AAC'));
    const diff = Math.abs((v.durationSec || probe.durationSec) - (a.durationSec || probe.durationSec));
    checks.push(check('av-duration', 'Audio vs video duration',
      diff > cfg.audioVideoDiffFailSec ? 'FAIL' : diff > cfg.audioVideoDiffWarnSec ? 'WARN' : 'PASS',
      `diff ${diff.toFixed(2)}s`, `<= ${cfg.audioVideoDiffFailSec}s`,
      diff > cfg.audioVideoDiffFailSec ? 'stream durations diverge — tail may be truncated (loudnorm lesson)' : 'stream durations aligned'));
  }

  if (sourceProbe?.video) {
    const s = sourceProbe.video;
    const ratio = s.bitrateBps ? bps / s.bitrateBps : 1;
    const rawMaster = s.bitrateBps > cfg.rawMasterBps;
    const status = rawMaster
      ? (bps >= k.bitrateFloorBps ? 'PASS' : 'FAIL')
      : ratio < cfg.sourceBitrateRatioFail ? 'FAIL' : ratio < cfg.sourceBitrateRatioWarn ? 'WARN' : 'PASS';
    checks.push(check('source-bitrate', 'Final vs source bitrate', status,
      `final ${(bps / 1e6).toFixed(2)} / source ${(s.bitrateBps / 1e6).toFixed(2)} Mbps = ${(ratio * 100).toFixed(0)}%`,
      rawMaster ? `raw master >${cfg.rawMasterBps / 1e6} Mbps: absolute floor governs`
                : `warn <${cfg.sourceBitrateRatioWarn * 100}%, fail <${cfg.sourceBitrateRatioFail * 100}%`,
      status === 'FAIL' ? 'final keeps too little of the source bitrate — compressed copy, not the original export'
        : status === 'WARN' ? 'final bitrate well below source; verify this encode was intentional'
        : 'final bitrate consistent with source quality'));
    const durDiff = Math.abs(probe.durationSec - sourceProbe.durationSec);
    checks.push(check('source-duration', 'Final vs source duration', durDiff > 1 ? 'WARN' : 'PASS',
      `diff ${durDiff.toFixed(2)}s`, '<= 1s', durDiff > 1 ? 'duration differs from source — check trims/tail' : 'duration matches source'));
  }
  return checks;
}

export function verdict(checks, approver, checkOnly) {
  const fails = checks.filter((c) => c.status === 'FAIL');
  const warns = checks.filter((c) => c.status === 'WARN');
  if (fails.length) return { allowed: false, exitCode: 2, label: 'BLOCKED — critical quality failure', fails: fails.length, warns: warns.length };
  if (checkOnly) return { allowed: false, exitCode: 3, label: 'NOT APPROVED FOR UPLOAD — check-only run', fails: 0, warns: warns.length };
  if (!approver) return { allowed: false, exitCode: 3, label: 'BLOCKED — awaiting human approval', fails: 0, warns: warns.length };
  return { allowed: true, exitCode: 0, label: 'PUBLISH ALLOWED', fails: 0, warns: warns.length };
}

// ---------- ffmpeg/ffprobe plumbing ----------

function ffprobe(file) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  const j = JSON.parse(out);
  const vs = j.streams.find((s) => s.codec_type === 'video');
  const as = j.streams.find((s) => s.codec_type === 'audio');
  const fps = vs ? evalRate(vs.avg_frame_rate) || evalRate(vs.r_frame_rate) : 0;
  const formatBps = Number(j.format?.bit_rate || 0);
  const audioBps = as ? Number(as.bit_rate || 0) : 0;
  return {
    file, durationSec: Number(j.format?.duration || vs?.duration || 0),
    formatBitrateBps: formatBps,
    video: vs ? {
      codec: vs.codec_name, width: vs.width, height: vs.height, fps,
      bitrateBps: Number(vs.bit_rate || 0) || Math.max(formatBps - audioBps, 0),
      durationSec: Number(vs.duration || j.format?.duration || 0),
    } : null,
    audio: as ? {
      codec: as.codec_name, bitrateBps: audioBps,
      durationSec: Number(as.duration || j.format?.duration || 0),
    } : null,
  };
}
function evalRate(r) {
  if (!r) return 0;
  const [a, b] = r.split('/').map(Number);
  return b ? a / b : a || 0;
}

function extractGray(file, t, w, h) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', file,
    '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 64 * 1024 * 1024 });
  if (buf.length < w * h) throw new Error(`frame extract at ${t}s returned ${buf.length} bytes, expected ${w * h}`);
  return buf.subarray(0, w * h);
}

function extractThumb(file, t, outPath) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', file,
    '-frames:v', '1', '-vf', 'scale=270:-2', '-q:v', '4', outPath]);
}

/** One decode pass: blackdetect + freezedetect (+ scene-cut timestamps). */
function scanArtifacts(file, cfg) {
  const filters = cfg.sceneScan
    ? `[0:v]split=2[a][b];[a]blackdetect=d=${cfg.blackFrameFailSec}:pix_th=0.10,freezedetect=n=-60dB:d=${cfg.freezeWarnSec}[x];[b]select='gt(scene,0.4)',showinfo[y]`
    : `[0:v]blackdetect=d=${cfg.blackFrameFailSec}:pix_th=0.10,freezedetect=n=-60dB:d=${cfg.freezeWarnSec}[x]`;
  const maps = cfg.sceneScan ? ['-map', '[x]', '-map', '[y]'] : ['-map', '[x]'];
  const r = spawnSync('ffmpeg', ['-v', 'info', '-i', file, '-filter_complex', filters,
    ...maps, '-an', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const log = r.stderr || '';
  const blacks = [...log.matchAll(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/g)]
    .map((m) => ({ start: +m[1], end: +m[2], duration: +m[3] }));
  const freezes = [...log.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => +m[1]);
  const scenes = [...log.matchAll(/pts_time:([\d.]+)/g)].map((m) => +m[1]);
  return { blacks, freezes, scenes };
}

function compareSsimPsnr(finalFile, sourceFile, startSec, seconds) {
  const run = (filter) => {
    const r = spawnSync('ffmpeg', ['-v', 'info',
      '-ss', String(startSec), '-t', String(seconds), '-i', finalFile,
      '-ss', String(startSec), '-t', String(seconds), '-i', sourceFile,
      '-filter_complex', `[0:v][1:v]${filter}`, '-an', '-f', 'null', '-'],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    return r.stderr || '';
  };
  const ssimLog = run('ssim');
  const ssim = ssimLog.match(/SSIM .*All:([\d.]+)/);
  const psnrLog = run('psnr');
  const psnr = psnrLog.match(/PSNR .*average:([\d.]+|inf)/);
  return {
    ssim: ssim ? Number(ssim[1]) : null,
    psnrDb: psnr ? (psnr[1] === 'inf' ? Infinity : Number(psnr[1])) : null,
  };
}

function hasTesseract() {
  return spawnSync('tesseract', ['--version'], { encoding: 'utf8' }).status === 0;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function writeReport(reportDir, report, contactSheetPath) {
  mkdirSync(reportDir, { recursive: true });
  writeFileSync(join(reportDir, 'quality-report.json'), JSON.stringify(report, null, 2));
  let contactImg = '';
  if (contactSheetPath && existsSync(contactSheetPath)) {
    const b64 = readFileSync(contactSheetPath).toString('base64');
    contactImg = `<h2>Contact sheet (sampled frames)</h2><img alt="contact sheet" style="max-width:100%" src="data:image/jpeg;base64,${b64}">`;
  }
  const rows = report.checks.map((c) =>
    `<tr class="${c.status.toLowerCase()}"><td>${esc(c.status)}</td><td>${esc(c.name)}</td><td>${esc(c.measured)}</td><td>${esc(c.threshold)}</td><td>${esc(c.detail)}</td></tr>`).join('\n');
  const frameRows = report.frames.map((f) =>
    `<tr><td>${f.t.toFixed(1)}s</td><td>${f.laplacian.toFixed(1)}</td><td>${f.blockiness.toFixed(3)}</td><td>${f.bandEdge.toFixed(4)}</td><td>${f.rightEdge == null ? '—' : f.rightEdge.toFixed(4)}</td></tr>`).join('\n');
  const probeRows = (p, label) => p ? `<h3>${label}</h3><table>
    <tr><th>File</th><td>${esc(p.file)}</td></tr>
    <tr><th>Video</th><td>${p.video ? `${p.video.width}x${p.video.height} ${esc(p.video.codec)} ${p.video.fps.toFixed(2)}fps ${(p.video.bitrateBps / 1e6).toFixed(2)} Mbps` : 'none'}</td></tr>
    <tr><th>Audio</th><td>${p.audio ? `${esc(p.audio.codec)} ${(p.audio.bitrateBps / 1000).toFixed(0)} kbps` : 'none'}</td></tr>
    <tr><th>Duration</th><td>${p.durationSec.toFixed(2)}s</td></tr></table>` : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Publish quality report — ${esc(basename(report.file))}</title>
<style>body{font-family:system-ui,sans-serif;margin:2rem;background:#0b1c22;color:#e8f2f4}
table{border-collapse:collapse;margin:1rem 0}th,td{border:1px solid #2b4a54;padding:.4rem .6rem;text-align:left}
tr.pass td:first-child{color:#4ade80}tr.warn td:first-child{color:#facc15}tr.fail td:first-child{color:#f87171;font-weight:700}
.verdict{font-size:1.4rem;font-weight:800;padding:1rem;border:2px solid ${report.verdict.allowed ? '#4ade80' : '#f87171'}}</style></head><body>
<h1>Publish quality report</h1>
<p>Generated ${esc(report.generatedAt)} · kind=${esc(report.kind)} · approver=${esc(report.approver || 'none')}</p>
<div class="verdict">${esc(report.verdict.label)} — PASS ${report.counts.pass} / WARN ${report.counts.warn} / FAIL ${report.counts.fail}</div>
${probeRows(report.probe, 'Final (exact upload file)')}
${probeRows(report.sourceProbe, 'Source original')}
<h2>Checks (counted)</h2>
<table><tr><th>Status</th><th>Check</th><th>Measured</th><th>Threshold</th><th>Detail</th></tr>${rows}</table>
<h2>Sampled frames</h2>
<table><tr><th>t</th><th>Laplacian variance</th><th>Blockiness</th><th>Subtitle-band edge density</th><th>Right-edge (x&gt;880) density</th></tr>${frameRows}</table>
${contactImg}
<p>Limits: sharpness/blockiness/subtitle-band metrics are calibrated heuristics, not a substitute for
viewing frames at real size; OCR ${report.ocrAvailable ? 'available' : 'unavailable on this machine — human frame check required'}.
Upscaling a compressed copy never restores original detail; a blocked file must be re-exported from the original.</p>
</body></html>`;
  const htmlPath = join(reportDir, 'quality-report.html');
  writeFileSync(htmlPath, html);
  return htmlPath;
}

export function resolveApprover(args) {
  if (args.approve) return args.approve;
  const candidates = [args.approvalFile, `${args.file}.approval.json`].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) {
      try {
        const j = JSON.parse(readFileSync(p, 'utf8'));
        if (j.approver) return String(j.approver);
      } catch { /* fall through */ }
    }
  }
  return null;
}

export function runGate(args) {
  const cfg = mergeConfig(DEFAULT_CONFIG,
    args.config ? JSON.parse(readFileSync(args.config, 'utf8')) : null);
  if (args.noSceneScan) cfg.sceneScan = false;
  const file = resolve(args.file);
  if (!existsSync(file)) throw new Error(`file not found: ${file}`);
  const source = args.source ? resolve(args.source) : null;
  if (source && !existsSync(source)) throw new Error(`source not found: ${source}`);

  const reportDir = resolve(args.reportDir ||
    join(dirname(file), `quality-report-${basename(file).replace(/\.[^.]+$/, '')}`));
  mkdirSync(reportDir, { recursive: true });

  const probe = ffprobe(file);
  const sourceProbe = source ? ffprobe(source) : null;
  const checks = [];
  const fg = filenameGuard(file);
  checks.push(check('filename', 'Filename guard (preview never publishes)', fg.status, fg.measured, 'no preview/720/upload85/upload70/draft/lowres marker', fg.detail));
  checks.push(...evaluateProbe(probe, args.kind, cfg, sourceProbe));

  // Frame sampling
  const frames = [];
  let contactSheetPath = null;
  if (probe.video && probe.durationSec > 0) {
    const { width: w, height: h } = probe.video;
    const count = cfg.sampleCount || Math.min(12, Math.max(5, Math.round(probe.durationSec / 15)));
    const times = Array.from({ length: count }, (_, i) => probe.durationSec * (i + 0.5) / count);

    const scan = scanArtifacts(file, cfg);
    const worstBlack = scan.blacks.reduce((m, b) => Math.max(m, b.duration), 0);
    checks.push(check('black-frames', 'Black frames', worstBlack > cfg.blackFrameFailSec ? 'FAIL' : 'PASS',
      scan.blacks.length ? `${scan.blacks.length} segment(s), longest ${worstBlack.toFixed(2)}s` : 'none',
      `no black segment > ${cfg.blackFrameFailSec}s`,
      worstBlack > cfg.blackFrameFailSec ? 'black/empty segment in publish file' : 'no black segment over threshold'));
    checks.push(check('freeze', 'Frozen frames', scan.freezes.length ? 'WARN' : 'PASS',
      scan.freezes.length ? `${scan.freezes.length} freeze(s) >= ${cfg.freezeWarnSec}s at ${scan.freezes.map((t) => t.toFixed(1) + 's').join(', ')}` : 'none',
      `no freeze >= ${cfg.freezeWarnSec}s`,
      scan.freezes.length ? 'long freeze — verify intentional (end card) vs stalled render' : 'no long freeze'));

    // Transition-adjacent samples: first frames after detected scene cuts.
    const transitionTimes = scan.scenes
      .filter((t) => t > 0.5 && t < probe.durationSec - 0.5)
      .slice(0, 6).map((t) => t + 0.42);
    const allTimes = [...times, ...transitionTimes].sort((a, b) => a - b);

    const vertical = h > w;
    const bandY0 = Math.floor(h * (vertical ? 0.58 : 0.78));
    const bandY1 = vertical ? Math.floor(1420 / 1920 * h) : h;
    const thumbPaths = [];
    allTimes.forEach((t, i) => {
      const gray = extractGray(file, t, w, h);
      frames.push({
        t, transition: transitionTimes.includes(t),
        laplacian: laplacianVariance(gray, w, h),
        blockiness: blockiness(gray, w, h),
        bandEdge: edgeDensity(gray, w, h, 0, bandY0, w, bandY1),
        rightEdge: vertical ? edgeDensity(gray, w, h, 880, bandY0, w, bandY1) : null,
      });
      const thumb = join(reportDir, `frame-${String(i).padStart(2, '0')}.jpg`);
      extractThumb(file, t, thumb);
      thumbPaths.push(thumb);
    });

    const lapMed = median(frames.map((f) => f.laplacian));
    const lapMin = Math.min(...frames.map((f) => f.laplacian));
    checks.push(check('sharpness', 'Blurry-frame check (Laplacian variance)',
      lapMed < cfg.sharpnessMedianFail ? 'FAIL' : lapMed < cfg.sharpnessMedianWarn ? 'WARN' : 'PASS',
      `median ${lapMed.toFixed(1)}, min ${lapMin.toFixed(1)} over ${frames.length} frames`,
      `median >= ${cfg.sharpnessMedianFail} (warn < ${cfg.sharpnessMedianWarn})`,
      lapMed < cfg.sharpnessMedianFail ? 'gross blur in sampled frames — re-export from original, do not upscale'
        : lapMed < cfg.sharpnessMedianWarn ? 'soft frames; view contact sheet at real size before approving'
        : 'sampled frames sharp by calibrated threshold'));

    const blockMed = median(frames.map((f) => f.blockiness));
    checks.push(check('blockiness', 'Compression blockiness',
      blockMed > cfg.blockinessFail ? 'FAIL' : blockMed > cfg.blockinessWarn ? 'WARN' : 'PASS',
      `median ratio ${blockMed.toFixed(3)}`, `warn > ${cfg.blockinessWarn}, fail > ${cfg.blockinessFail}`,
      blockMed > cfg.blockinessWarn ? 'visible 8x8 blocking tendency — check contact sheet / raise bitrate' : 'no blocking tendency'));

    const bandMed = median(frames.map((f) => f.bandEdge));
    const ocr = hasTesseract();
    checks.push(check('subtitle-band', 'Burned-subtitle band presence/readability proxy',
      bandMed >= cfg.subtitleBandEdgeMin ? 'PASS' : 'WARN',
      `median band edge density ${bandMed.toFixed(4)}`, `>= ${cfg.subtitleBandEdgeMin}`,
      bandMed >= cfg.subtitleBandEdgeMin
        ? `text-like edges present in subtitle safe band${ocr ? '' : ' (OCR unavailable — human frame check still required)'}`
        : 'little text-like edge content in subtitle band — subtitles may be missing/unreadable; human frame check required'));

    if (vertical) {
      const rightMed = median(frames.map((f) => f.rightEdge));
      checks.push(check('subtitle-safe-x', 'Subtitle safe zone x<=880 (vertical)',
        rightMed > cfg.rightEdgeWarn ? 'WARN' : 'PASS',
        `median right-edge density ${rightMed.toFixed(4)}`, `warn > ${cfg.rightEdgeWarn}`,
        rightMed > cfg.rightEdgeWarn
          ? 'dense edges right of x=880 in subtitle band — possible text under Shorts buttons; view frames'
          : 'no dense right-edge content in subtitle band'));
    }

    if (thumbPaths.length) {
      contactSheetPath = join(reportDir, 'contact-sheet.jpg');
      const cols = Math.min(4, thumbPaths.length);
      const rowsN = Math.ceil(thumbPaths.length / cols);
      try {
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(reportDir, 'frame-%02d.jpg'),
          '-filter_complex', `tile=${cols}x${rowsN}:margin=4:padding=4`, '-frames:v', '1', contactSheetPath]);
      } catch { contactSheetPath = null; }
    }
  }

  // Source comparison SSIM/PSNR on a sampled segment
  if (source && probe.video && sourceProbe?.video) {
    const sameDims = probe.video.width === sourceProbe.video.width && probe.video.height === sourceProbe.video.height;
    if (!sameDims) {
      checks.push(check('ssim', 'SSIM/PSNR vs source', 'WARN', 'dimensions differ', 'same dimensions to compare',
        'cannot compute SSIM/PSNR across different dimensions — resolution/bitrate checks govern'));
    } else {
      try {
        const start = Math.min(probe.durationSec * 0.1, Math.max(probe.durationSec - cfg.compareSeconds - 1, 0));
        const { ssim, psnrDb } = compareSsimPsnr(file, source, start, cfg.compareSeconds);
        if (ssim == null && psnrDb == null) throw new Error('no SSIM/PSNR in ffmpeg output');
        const status = (ssim != null && ssim < cfg.ssimFail) || (psnrDb != null && psnrDb < cfg.psnrFailDb) ? 'FAIL'
          : (ssim != null && ssim < cfg.ssimWarn) || (psnrDb != null && psnrDb < cfg.psnrWarnDb) ? 'WARN' : 'PASS';
        checks.push(check('ssim', 'SSIM/PSNR vs source (sampled segment)', status,
          `SSIM ${ssim == null ? 'n/a' : ssim.toFixed(4)}, PSNR ${psnrDb == null ? 'n/a' : psnrDb === Infinity ? 'inf' : psnrDb.toFixed(1) + ' dB'} @ ${start.toFixed(1)}s+${cfg.compareSeconds}s`,
          `SSIM warn <${cfg.ssimWarn} fail <${cfg.ssimFail}; PSNR warn <${cfg.psnrWarnDb}dB fail <${cfg.psnrFailDb}dB`,
          status === 'PASS' ? 'final closely matches source original'
            : 'final diverges from source — compression loss; publish a higher-quality export'));
      } catch (e) {
        checks.push(check('ssim', 'SSIM/PSNR vs source', 'WARN', 'not computed', 'SSIM/PSNR sampled',
          `could not compute (${e.message}) — not claimed as pass`));
      }
    }
  }

  const approver = resolveApprover(args);
  const v = verdict(checks, approver, !!args.checkOnly);
  const counts = {
    pass: checks.filter((c) => c.status === 'PASS').length,
    warn: checks.filter((c) => c.status === 'WARN').length,
    fail: checks.filter((c) => c.status === 'FAIL').length,
  };
  const report = {
    generatedAt: new Date().toISOString(), file, source, kind: args.kind,
    approver, checkOnly: !!args.checkOnly, probe, sourceProbe, checks, frames,
    counts, verdict: v, ocrAvailable: hasTesseract(), config: cfg,
  };
  const htmlPath = writeReport(reportDir, report, contactSheetPath);
  return { report, reportDir, htmlPath, contactSheetPath, exitCode: v.exitCode };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const { report, reportDir, htmlPath, exitCode } = runGate(args);
    for (const c of report.checks) console.log(`${c.status.padEnd(4)} ${c.name}: ${c.measured} [${c.threshold}]`);
    console.log(`\nPASS ${report.counts.pass} / WARN ${report.counts.warn} / FAIL ${report.counts.fail}`);
    console.log(`VERDICT: ${report.verdict.label}${report.approver ? ` (approver: ${report.approver})` : ''}`);
    console.log(`Report: ${htmlPath}\nJSON:   ${join(reportDir, 'quality-report.json')}`);
    process.exit(exitCode);
  } catch (e) {
    console.error(`publish-quality-gate: ${e.message}`);
    process.exit(1);
  }
}
