# Explainer Video (`doorlessai/explainer-video`) — Agent Guide

Welcome! This repository is an open-source (MIT) pure-code motion graphics & YouTube explainer video studio for AI coding agents (**Google Antigravity**, **Claude Code**, **OpenAI Codex**, **Cursor**, and **Gemini CLI**).

## Key Entry Points
- **Main Skill Workflow**: [`skills/explainer-video/SKILL.md`](skills/explainer-video/SKILL.md)
- **Director & Retention Playbook**: [`skills/explainer-video/references/director-playbook.md`](skills/explainer-video/references/director-playbook.md)
- **Engine & CLI Architecture**: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- **100+ YouTube 3D & Animation Styles and Developer Launches** (132 templates): [`styles/INDEX.md`](styles/INDEX.md)
- **Antigravity Interactive Studio MCP Server**: [`core/mcp/server.mjs`](core/mcp/server.mjs)

## Golden Guardrails
1. **Deterministic Frame Function**: Scene visuals must depend strictly on `t` (seconds). Never use `Math.random()` or wall-clock `Date.now()`.
2. **Dual-Aspect Native**: Every scene must adapt cleanly to `16:9` (`1920×1080`) and `9:16` (`1080×1920`) using `st.isPortrait` and `st.safe`.
3. **Mandatory QA**: Always run `node core/render/readcheck.mjs <style-or-html> --aspect both` and `npm test` after modifying core runtime or style demos.
4. **Scientific & Educational QA** (science/education videos): run `node core/qa/science-qa.mjs pre --storyboard storyboard.json` before rendering and `node core/qa/science-qa.mjs post --storyboard storyboard.json --video <final.mp4> --srt <captions.srt>` on the real final file. Scientific accuracy, plain comprehensibility, and hook/pacing/curiosity retention rank equal; never use misleading clickbait. A `blocked` gate (critical/major findings) blocks approval — fix, re-render, re-run both gates. Never fabricate citations, and never claim video inspection when only script/storyboard/subtitles were reviewed. Playbook: `skills/explainer-video/references/scientific-qa.md`.
5. **Production Modes & Originality** (science/education): Sciencepedia reels default to concise under-3-minute (≈2–3min, <180s) — do not shorten reels to 35–55s (Linh, 2026-12-22); SHORTS 35–55s and LONG-FORM 5–8min only when explicitly ordered for that video, declared via `mode` in storyboard. Lock continuity bible, per-scene `syncCue`, declared original contribution, anti-generic checks, and a recorded final review before export. Playbook: `skills/explainer-video/references/production-modes.md`. Never claim content automatically qualifies for YouTube monetization. Long-form role model: Tập 3 “CUỘC CHIẾN TRONG MÁU” v2 `out/immune-war-ep3-16x9-v2-camera-ambient.mp4` (89 scenes/89 illustrations, +35 images, ≤9.9s/scene, YouTube `ppSpMl1JZuA`, Linh 2026-12-24 23:07), superseding the bone-marrow cut (history/voice-subtitle reference) — one illustration per scene ≤10s, sentence-synced timing, hand-anchored labels shown when the term is spoken, AFFINE subpixel camera (never integer zoompan), ambient under voice, every-scene midpoint audit; DNA v6 remains the reel role model. Cover role model “NHÀ MÁY TỦY XƯƠNG”: huge straight horizontal text, Sciencepedia pill lower-left, no episode/series text on the cover. Full lessons: `skills/explainer-video/references/sciencepedia-lessons.md`.
