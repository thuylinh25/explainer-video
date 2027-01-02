import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_CONFIG, evaluateProbe, filenameGuard, laplacianVariance,
  mergeConfig, parseArgs, verdict,
} from './publish-quality-gate.mjs';

const script = fileURLToPath(new URL('./publish-quality-gate.mjs', import.meta.url));
const cfg = DEFAULT_CONFIG;
const goodProbe = {
  durationSec: 120,
  video: { codec: 'h264', width: 1080, height: 1920, fps: 30, bitrateBps: 5_200_000, durationSec: 120 },
  audio: { codec: 'aac', bitrateBps: 160_000, durationSec: 120 },
};

test('filename guard blocks compressed previews, passes originals', () => {
  for (const n of ['ep1-preview720-v1.mp4', 'ep4-upload85.mp4', 'reel-draft.mp4', 'x-lowres.mp4', 'y-compressed.mp4'])
    assert.equal(filenameGuard(n).status, 'FAIL', n);
  assert.equal(filenameGuard('cancer-ep4-funnel-reel.mp4').status, 'PASS');
});

test('probe evaluation: HD reel passes, blurry specs fail', () => {
  const ok = evaluateProbe(goodProbe, 'shorts', cfg);
  assert.equal(ok.filter((c) => c.status === 'FAIL').length, 0, JSON.stringify(ok));

  const blurry = structuredClone(goodProbe);
  blurry.video = { codec: 'h264', width: 540, height: 960, fps: 24, bitrateBps: 900_000, durationSec: 120 };
  const bad = evaluateProbe(blurry, 'shorts', cfg);
  for (const id of ['resolution', 'fps', 'bitrate'])
    assert.equal(bad.find((c) => c.id === id).status, 'FAIL', id);

  const long95 = { durationSec: 800, audio: { codec: 'aac', bitrateBps: 96_000, durationSec: 800 },
    video: { codec: 'h264', width: 1920, height: 1080, fps: 30, bitrateBps: 818_000, durationSec: 800 } };
  assert.equal(evaluateProbe(long95, 'long', cfg).find((c) => c.id === 'bitrate').status, 'FAIL');

  const over = structuredClone(goodProbe); over.durationSec = 200;
  assert.equal(evaluateProbe(over, 'shorts', cfg).find((c) => c.id === 'duration').status, 'FAIL');
  assert.equal(evaluateProbe(over, 'reel', cfg).find((c) => c.id === 'duration').status, 'WARN');
});

test('upscale and source-bitrate collapse are critical', () => {
  const source = { durationSec: 120, audio: goodProbe.audio,
    video: { codec: 'h264', width: 540, height: 960, fps: 30, bitrateBps: 1_000_000, durationSec: 120 } };
  const checks = evaluateProbe(goodProbe, 'shorts', cfg, source);
  assert.equal(checks.find((c) => c.id === 'upscale').status, 'FAIL');

  const master = { durationSec: 120, audio: goodProbe.audio,
    video: { codec: 'h264', width: 1080, height: 1920, fps: 30, bitrateBps: 8_000_000, durationSec: 120 } };
  const collapsed = structuredClone(goodProbe); collapsed.video.bitrateBps = 1_500_000;
  assert.equal(evaluateProbe(collapsed, 'shorts', cfg, master)
    .find((c) => c.id === 'source-bitrate').status, 'FAIL');
});

test('verdict: approval token required, check-only never allows upload', () => {
  const pass = [{ status: 'PASS' }, { status: 'WARN' }];
  assert.deepEqual(verdict(pass, 'Linh (ordered 2027-01-02)', false).exitCode, 0);
  assert.equal(verdict(pass, null, false).exitCode, 3);
  assert.equal(verdict(pass, 'Linh', true).exitCode, 3);
  assert.equal(verdict([{ status: 'FAIL' }], 'Linh', false).exitCode, 2);
});

test('config override merges kind thresholds', () => {
  const merged = mergeConfig(cfg, { kinds: { shorts: { bitrateFloorBps: 1000 } }, allowedFps: [24, 30] });
  assert.equal(merged.kinds.shorts.bitrateFloorBps, 1000);
  assert.equal(merged.kinds.shorts.width, 1080);
  assert.deepEqual(merged.allowedFps, [24, 30]);
  assert.equal(cfg.kinds.shorts.bitrateFloorBps, 4_000_000, 'defaults not mutated');
});

test('laplacian separates sharp synthetic frame from blurred one', () => {
  const w = 128, h = 128;
  const sharp = Buffer.alloc(w * h), blurred = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    sharp[y * w + x] = (x + y) % 2 ? 255 : 0;
    blurred[y * w + x] = 128 + Math.round(10 * Math.sin(x / 20));
  }
  assert.ok(laplacianVariance(sharp, w, h) > 100 * laplacianVariance(blurred, w, h));
});

test('parseArgs validates kind and required file', () => {
  assert.throws(() => parseArgs([]), /--file/);
  assert.throws(() => parseArgs(['--file', 'a.mp4', '--kind', 'wide']), /--kind/);
  assert.equal(parseArgs(['--file', 'a.mp4', '--check-only']).checkOnly, true);
});

// ---- integration: tiny synthetic videos through the real CLI ----
function makeVideo(dir, name, { w = 1080, h = 1920, crf = 16, blur = false } = {}) {
  const out = join(dir, name);
  const vf = blur ? `scale=${w / 4}:${h / 4},scale=${w}:${h}:flags=bilinear,boxblur=8` : 'null';
  execFileSync('ffmpeg', ['-v', 'error', '-y',
    '-f', 'lavfi', '-i', `testsrc2=size=${w}x${h}:rate=30:duration=2`,
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
    '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf),
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out]);
  return out;
}
function runCli(args) {
  return spawnSync('node', [script, ...args], { encoding: 'utf8' });
}

test('integration: sharp synthetic passes with approval, blocked without', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pqg-'));
  const file = makeVideo(dir, 'synthetic-final.mp4');
  const config = join(dir, 'config.json');
  // Synthetic testsrc2 compresses far below real-content bitrate; relax only
  // the bitrate floors via documented config, keep every other check real.
  writeFileSync(config, JSON.stringify({ kinds: { shorts: { bitrateFloorBps: 100_000, bitrateWarnBps: 120_000, bppFloor: 0.001 } }, sampleCount: 5 }));
  const reportDir = join(dir, 'report');

  const noApproval = runCli(['--file', file, '--kind', 'shorts', '--config', config, '--report-dir', reportDir]);
  assert.equal(noApproval.status, 3, noApproval.stdout + noApproval.stderr);
  assert.match(noApproval.stdout, /awaiting human approval/);

  const approved = runCli(['--file', file, '--kind', 'shorts', '--config', config,
    '--report-dir', reportDir, '--approve', 'Linh (ordered 2027-01-02)']);
  assert.equal(approved.status, 0, approved.stdout + approved.stderr);
  assert.match(approved.stdout, /PUBLISH ALLOWED/);
  assert.ok(existsSync(join(reportDir, 'quality-report.html')));
  assert.ok(existsSync(join(reportDir, 'contact-sheet.jpg')));
  const json = JSON.parse(readFileSync(join(reportDir, 'quality-report.json'), 'utf8'));
  assert.equal(json.verdict.allowed, true);
  assert.ok(json.counts.pass > 0 && json.counts.fail === 0);
});

test('integration: preview-named, low-res and blurred files are blocked', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pqg-bad-'));
  const good = makeVideo(dir, 'synthetic-final.mp4');
  const preview = join(dir, 'synthetic-preview720.mp4');
  copyFileSync(good, preview);
  const r1 = runCli(['--file', preview, '--kind', 'shorts', '--report-dir', join(dir, 'r1'),
    '--approve', 'Linh (ordered 2027-01-02)']);
  assert.equal(r1.status, 2, r1.stdout);
  assert.match(r1.stdout, /FAIL Filename guard/);

  const lowres = makeVideo(dir, 'synthetic-low.mp4', { w: 540, h: 960, crf: 28 });
  const r2 = runCli(['--file', lowres, '--kind', 'shorts', '--report-dir', join(dir, 'r2'),
    '--approve', 'Linh (ordered 2027-01-02)']);
  assert.equal(r2.status, 2, r2.stdout);
  assert.match(r2.stdout, /FAIL Resolution/);

  const blurred = makeVideo(dir, 'synthetic-blurred.mp4', { crf: 30, blur: true });
  const r3 = runCli(['--file', blurred, '--kind', 'shorts', '--report-dir', join(dir, 'r3'),
    '--approve', 'Linh (ordered 2027-01-02)']);
  assert.equal(r3.status, 2, r3.stdout);
});
