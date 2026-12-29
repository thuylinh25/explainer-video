#!/usr/bin/env node
/**
 * explainer-video · core/tests/science-qa.test.mjs
 * Tests for the integrated Scientific & Educational QA system.
 * Run standalone: node core/tests/science-qa.test.mjs  (also suite 9 of npm test)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { detectDomains, DOMAINS } from "../qa/domains.mjs";
import { normalizeStoryboard, scriptToScenes, parseSrt, reviewStoryboard } from "../qa/review.mjs";
import { renderVietnameseReport } from "../qa/report.mjs";
import { runScienceQa } from "../qa/science-qa.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let passed = 0;
const pass = (label) => { passed++; console.log(`  ✓ ${label}`); };

/* 1. Domain detection covers all 8 supported domains */
{
  const samples = {
    medicine: "Bệnh nhân ung thư hóa trị cần theo dõi triệu chứng",
    anatomy: "Giải phẫu thận và mạch máu trong cơ quan",
    biology: "Tế bào có ty thể và ribosome tạo protein",
    genetics: "DNA phiên mã thành mRNA, đột biến trên nhiễm sắc thể",
    physics: "Lực hấp dẫn và năng lượng sóng điện trường",
    chemistry: "Phản ứng phân tử liên kết nguyên tử electron",
    astronomy: "Ngân hà, hố đen và quỹ đạo hành tinh quanh mặt trời",
    "earth-science": "Khí hậu, mảng kiến tạo, động đất và đại dương",
  };
  assert.equal(DOMAINS.length, 8);
  for (const [id, text] of Object.entries(samples)) {
    assert.ok(detectDomains(text).some((d) => d.id === id), `domain ${id} not detected`);
  }
  pass("Domain detection: medicine/anatomy/biology/genetics/physics/chemistry/astronomy/earth-science");
}

/* 2. A clean, plain, well-hooked storyboard passes the gate */
const goodBoard = normalizeStoryboard({
  title: "Vì sao ty thể có DNA dạng vòng?",
  learningObjectives: ["Giải thích DNA ty thể dạng vòng"],
  references: [{ publisher: "NIH NHGRI", title: "Mitochondrial DNA", url: "https://www.genome.gov" }],
  scenes: [
    { start: 0, end: 12, title: "Hook",
      narration: "Vì sao trong tế bào lại có một vòng DNA nhỏ nằm ngoài nhân? Đó là DNA của ty thể, nhà máy năng lượng của tế bào.",
      visual: "Ty thể bóng ướt, vòng DNA phát sáng bên trong", labels: ["Ty thể · DNA dạng vòng"],
      introduces: ["ty thể"] },
    { start: 12, end: 26, title: "Cơ chế",
      narration: "Tiếp theo, vòng DNA này mang hướng dẫn tạo một số protein qua cơ chế phiên mã, giống DNA trong nhân nhưng ngắn hơn nhiều.",
      visual: "Vòng DNA ty thể cạnh nhiễm sắc thể trong nhân tế bào", labels: ["Nhiễm sắc thể", "Nhân tế bào"],
      uses: ["ty thể"] },
    { start: 26, end: 38, title: "Kết luận",
      narration: "Tóm lại, ty thể giữ vòng DNA riêng vì tổ tiên của nó từng là vi khuẩn sống độc lập, nên tế bào có hai nơi lưu hướng dẫn.",
      visual: "Ty thể và nhân tế bào cùng khung", labels: ["Ty thể"] },
  ],
});
{
  const r = reviewStoryboard(goodBoard, { phase: "pre" });
  assert.notEqual(r.gate, "blocked", JSON.stringify(r.issues, null, 2));
  assert.ok(r.domains.some((d) => d.id === "genetics"));
  assert.equal(r.videoInspected, false);
  pass("Clean storyboard is not blocked; pre-gate honestly reports video not inspected");
}

/* 3. Scientific/logic/visual/engagement failures block the gate */
{
  const bad = normalizeStoryboard({
    title: "Thần dược chữa khỏi 100% ung thư, bác sĩ không muốn bạn biết",
    scenes: [
      { start: 0, end: 35, narration: "Xin chào, chào mừng các bạn. Thuốc này luôn chữa khỏi mọi trường hợp, hiệu quả 100% sau 3 ngày. Bệnh nhân tự uống 500 mg mỗi ngày, không cần đi khám.",
        visual: "Chuỗi xoắn DNA", labels: ["Ty thể · DNA dạng vòng nhỏ"] },
      { start: 35, end: 50, narration: "Cơ chế phosphoryl hóa ubiquitin apoptosis cytokine interleukin angiogenesis diễn ra qua PD-L1.",
        visual: "", labels: [], uses: ["chạc sao chép"] },
      { start: 50, end: 65, narration: "Cơ chế phosphoryl hóa ubiquitin apoptosis cytokine interleukin angiogenesis diễn ra qua PD-L1.",
        visual: "Hình trừu tượng", labels: [] },
    ],
  });
  const r = reviewStoryboard(bad, { phase: "pre" });
  assert.equal(r.gate, "blocked");
  const titles = r.issues.map((i) => i.title).join(" | ");
  for (const needle of ["Clickbait", "tuyệt đối", "liều lượng", "nguy hiểm", "20 giây",
                        "chưa được giải thích", "thuật ngữ khó", "trước khi giới thiệu", "lặp lại"]) {
    assert.ok(titles.includes(needle), `missing finding: ${needle} in ${titles}`);
  }
  // structure named in label but narration/visual mismatch is flagged
  assert.ok(r.issues.some((i) => i.category === "alignment"));
  // every issue carries the full automated-revision payload
  for (const i of r.issues) {
    assert.ok(i.location && i.category && i.severity && i.explanation && i.correction && i.revisionPrompt);
  }
  assert.ok(r.scores.scientificAccuracy < 100 && r.scores.educationalQuality < 100);
  pass("Blocked gate: clickbait/absolute/dose/unsafe/>20s/jargon/undefined/repetition/alignment findings with revision prompts");
}

/* 4. Vietnamese report contains every required section + honesty scope */
{
  const r = reviewStoryboard(goodBoard, { phase: "pre" });
  const md = renderVietnameseReport(r);
  for (const h of ["Đánh giá tổng thể", "Điểm theo hạng mục", "Lĩnh vực khoa học",
                   "kiểm chứng khoa học", "logic, mạch kể", "độ chính xác hình ảnh",
                   "chất lượng giáo dục", "Sửa bắt buộc", "Tham chiếu", "Khuyến nghị đăng bài",
                   "CHƯA kiểm tra file video thật", "heuristic"]) {
    assert.ok(md.includes(h), `report missing: ${h}`);
  }
  pass("Vietnamese QA report: all sections, heuristic disclaimer, honest inspection scope");
}

/* 5. SRT parsing + subtitle/script alignment */
{
  const cues = parseSrt("1\n00:00:00,000 --> 00:00:03,500\nVì sao ty thể có DNA?\n\n2\n00:00:03,500 --> 00:00:07,000\nVòng DNA nhỏ ngoài nhân.\n");
  assert.equal(cues.length, 2);
  assert.equal(cues[0].end, 3.5);
  const board = scriptToScenes("Ty thể có DNA dạng vòng.\n\nNhân tế bào chứa nhiễm sắc thể.");
  assert.equal(board.scenes.length, 2);
  pass("SRT parsing and plain-script scene splitting");
}

/* 6. CLI pre/post end-to-end, incl. real keyframe extraction when ffmpeg exists */
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "science-qa-test-"));
  try {
    const sbPath = path.join(tmp, "storyboard.json");
    fs.writeFileSync(sbPath, JSON.stringify({
      title: goodBoard.title, learningObjectives: goodBoard.learningObjectives,
      references: goodBoard.references,
      scenes: goodBoard.scenes.map(({ index, id, ...s }) => s),
    }));
    const pre = await runScienceQa(["pre", "--storyboard", sbPath,
      "--out", path.join(tmp, "qa-pre.md"), "--json", path.join(tmp, "qa-pre.json")]);
    assert.equal(pre.exitCode, 0);
    assert.ok(fs.readFileSync(path.join(tmp, "qa-pre.md"), "utf-8").includes("Báo cáo QA"));

    const hasFfmpeg = spawnSync("ffmpeg", ["-version"], { encoding: "utf-8" }).status === 0;
    if (hasFfmpeg) {
      const video = path.join(tmp, "final.mp4");
      const gen = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi",
        "-i", "testsrc=duration=38:size=360x640:rate=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", video],
        { encoding: "utf-8" });
      assert.equal(gen.status, 0, gen.stderr);
      const srt = path.join(tmp, "captions.srt");
      fs.writeFileSync(srt, goodBoard.scenes.map((s, i) =>
        `${i + 1}\n00:00:${String(Math.floor(s.start)).padStart(2, "0")},000 --> 00:00:${String(Math.floor(s.end)).padStart(2, "0")},000\n${s.narration}\n`).join("\n"));
      const post = await runScienceQa(["post", "--storyboard", sbPath, "--video", video,
        "--srt", srt, "--keyframes-dir", path.join(tmp, "frames"),
        "--out", path.join(tmp, "qa-post.md"), "--json", path.join(tmp, "qa-post.json")]);
      assert.equal(post.result.videoInspected, true, "post gate must extract real keyframes");
      assert.ok(fs.readdirSync(path.join(tmp, "frames")).length >= 3);
      assert.ok(fs.readFileSync(path.join(tmp, "qa-post.md"), "utf-8").includes("ĐÃ trích"));
    }
    // blocked storyboard exits 2 through the real CLI entrypoint
    const badPath = path.join(tmp, "bad.json");
    fs.writeFileSync(badPath, JSON.stringify({ title: "Sốc: thần dược chữa khỏi 100%",
      scenes: [{ start: 0, end: 30, narration: "Thuốc luôn chữa khỏi mọi trường hợp.", visual: "DNA", labels: [] }] }));
    const cli = spawnSync(process.execPath,
      [path.join(REPO_ROOT, "core/cli.mjs"), "qa", "pre", "--storyboard", badPath, "--out", path.join(tmp, "bad.md")],
      { encoding: "utf-8" });
    assert.equal(cli.status, 2, cli.stdout + cli.stderr);
    pass("CLI pre/post gates, real keyframe extraction, blocked exit code 2 via explainer-video qa");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}


/* 7. Production modes: Shorts 35-55s / long-form 5-8min, hook, continuity,
 *    originality, anti-generic, sync cues, final review */
{
  const shorts = normalizeStoryboard({
    mode: "shorts", title: "Vì sao gan không đau?",
    hook: { text: "Gan không đau, vì sao bệnh bị phát hiện muộn?", visual: "Gan bóng ướt", payoffScene: 3 },
    continuity: { subject: "same liver", environment: "teal void", lighting: "warm key upper-left" },
    originality: { contribution: "Đối chứng gan lành/tổn thương", analogy: "Nhà máy lọc không chuông báo" },
    references: [{ publisher: "NIDDK", title: "Liver Disease", url: "https://www.niddk.nih.gov" }],
    scenes: [
      { start: 0, end: 8, narration: "Vì sao gan bệnh mà không đau? Gan gần như không có dây thần kinh đau bên trong.",
        visual: "Gan bóng ướt, không thấy dây thần kinh đau bên trong", labels: ["Gan"], syncCue: "không có dây thần kinh đau" },
      { start: 8, end: 26, narration: "Tiếp theo, tế bào gan tổn thương âm thầm qua cơ chế viêm, nên xét nghiệm mới phát hiện sớm.",
        visual: "Cận cảnh tế bào gan tổn thương", labels: ["Gan"], syncCue: "tế bào gan tổn thương" },
      { start: 26, end: 45, narration: "Tóm lại, gan không đau nên bệnh dễ bị phát hiện muộn; hãy đi khám khi có dấu hiệu bất thường, không thay thế tư vấn y tế.",
        visual: "Gan và bác sĩ đối chứng", labels: ["Gan"], syncCue: "gan không đau" },
    ],
  });
  const ok = reviewStoryboard(shorts, { phase: "pre" });
  assert.equal(ok.mode, "shorts");
  assert.notEqual(ok.gate, "blocked", JSON.stringify(ok.issues, null, 2));

  const badShorts = normalizeStoryboard({ mode: "shorts", title: "Gan",
    scenes: [{ start: 0, end: 90, narration: "Bạn có biết gan lọc máu?", visual: "Gan" },
             { start: 90, end: 100, narration: "Gan lọc máu mỗi ngày.", visual: "Gan" }] });
  const bad = reviewStoryboard(badShorts, { phase: "post" });
  const titles = bad.issues.map((i) => i.title).join(" | ");
  for (const needle of ["ngoài khung Shorts", "hook 1–3 giây", "continuity bible",
                        "giá trị giáo dục gốc", "hàng loạt", "syncCue", "nguyên một minh họa", "final review"]) {
    assert.ok(titles.includes(needle), `missing mode finding: ${needle} in ${titles}`);
  }
  assert.equal(bad.gate, "blocked");

  const longBad = reviewStoryboard(normalizeStoryboard({ mode: "long-form", title: "Gan",
    scenes: [{ start: 0, end: 60, narration: "Vì sao gan quan trọng?", visual: "Gan" }] }), { phase: "pre" });
  assert.ok(longBad.issues.some((i) => i.title.includes("ngoài khung Long-form")));
  assert.ok(longBad.issues.some((i) => i.title.includes("chương")));

  // legacy storyboard without mode keeps old behaviour (no duration gate)
  const legacy = reviewStoryboard(goodBoard, { phase: "pre" });
  assert.equal(legacy.mode, null);
  assert.ok(!legacy.issues.some((i) => i.title.includes("ngoài khung")));
  pass("Production modes: Shorts/long-form duration, hook, continuity, originality, anti-generic, sync, final review; legacy unaffected");
}

/* 8. Reel mode (default 120-180s), hook payoff, filler, redundancy, analytics */
{
  const reelScene = (start, end, narration, visual) =>
    ({ start, end, narration, visual, labels: ["Gan"], syncCue: narration.split(" ").slice(0, 3).join(" ") });
  const reelBoard = (dur, extra = {}) => {
    const scenes = [reelScene(0, 15, "Vì sao gan bệnh mà không đau? Gan gần như không có dây thần kinh đau bên trong.", "Gan bóng ướt toàn cảnh")];
    const beats = [
      "Tiếp theo, tế bào gan tổn thương âm thầm qua cơ chế viêm kéo dài nhiều năm trời.",
      "Nhưng bao gan vẫn chưa căng, nên tín hiệu đau chưa hề xuất hiện ở giai đoạn này.",
      "Khi đó xét nghiệm máu mới phát hiện men gan tăng, sớm hơn triệu chứng rất nhiều.",
      "Quay lại câu hỏi đầu: thiếu dây thần kinh đau khiến bệnh tiến triển lặng lẽ.",
      "Ở bước muộn, xơ hóa làm gan cứng dần và chức năng lọc máu suy giảm rõ rệt.",
      "Vì vậy siêu âm định kỳ giúp thấy tổn thương trước khi biến chứng xuất hiện.",
      "Tiếp theo, vàng da và mệt mỏi thường chỉ rõ khi gan đã mất nhiều dự trữ.",
      "Nhưng phát hiện sớm vẫn giúp điều trị nguyên nhân và bảo vệ phần gan còn lại.",
    ];
    for (let t = 15, k = 0; t < dur - 20; t += 15, k++) {
      scenes.push(reelScene(t, Math.min(t + 15, dur - 20), beats[k % beats.length],
        `Cận cảnh tế bào gan viêm giai đoạn ${t}`));
    }
    scenes.push(reelScene(dur - 20, dur, "Tóm lại, gan không đau nên bệnh dễ phát hiện muộn; hãy đi khám khi có dấu hiệu bất thường.", "Gan và bác sĩ đối chứng"));
    return normalizeStoryboard({
      mode: "reel", title: "Vì sao gan không đau?",
      hook: { text: "Gan không đau, vì sao bệnh phát hiện muộn?", visual: "Gan bóng ướt", payoffScene: scenes.length },
      continuity: { subject: "same liver", environment: "teal void", lighting: "warm key" },
      originality: { contribution: "Đối chứng gan lành/tổn thương", analogy: "Nhà máy lọc không chuông báo" },
      analytics: { hookType: "paradox", payoffAtSec: dur - 15, series: "gan", experimentId: null },
      references: [{ publisher: "NIDDK", title: "Liver Disease", url: "https://www.niddk.nih.gov" }],
      scenes,
      ...extra,
    });
  };
  // regression: a correctly-sized ~140s reel must NOT hit the 35-55s Shorts gate
  const okReel = reviewStoryboard(reelBoard(140), { phase: "pre" });
  assert.equal(okReel.mode, "reel");
  assert.ok(!okReel.issues.some((i) => i.title.includes("ngoài khung")), JSON.stringify(okReel.issues, null, 2));
  // over the <180s cap = major; under 56s = minor confirm-not-shorts; 56-119 = info only
  const longReel = reviewStoryboard(reelBoard(200), { phase: "pre" });
  assert.ok(longReel.issues.some((i) => i.title.includes("ngoài khung Reel") && i.severity === "major"));
  const tinyReel = reviewStoryboard(reelBoard(45), { phase: "pre" });
  assert.ok(tinyReel.issues.some((i) => i.title.includes("ngoài khung Reel") && i.severity === "minor"));
  const shortReel = reviewStoryboard(reelBoard(90), { phase: "pre" });
  assert.ok(shortReel.issues.some((i) => i.title.includes("dưới dải mặc định") && i.severity === "info"));
  assert.ok(!shortReel.issues.some((i) => i.title.includes("ngoài khung")));

  // hook payoff validation: missing / nonexistent / no hook-term overlap / too early
  const noPayoff = reviewStoryboard(reelBoard(140, {
    hook: { text: "Gan không đau, vì sao bệnh phát hiện muộn?", visual: "Gan" } }), { phase: "pre" });
  assert.ok(noPayoff.issues.some((i) => i.title.includes("chưa khai báo payoffScene")));
  const badPayoff = reviewStoryboard(reelBoard(140, {
    hook: { text: "Gan không đau?", visual: "Gan", payoffScene: 99 } }), { phase: "pre" });
  assert.ok(badPayoff.issues.some((i) => i.title.includes("không tồn tại") && i.severity === "major"));
  const earlyPayoff = reviewStoryboard(reelBoard(140, {
    hook: { text: "Gan không đau, vì sao bệnh phát hiện muộn?", visual: "Gan", payoffScene: 1 } }), { phase: "pre" });
  assert.ok(earlyPayoff.issues.some((i) => i.title.includes("trước nửa video")));

  // repeated stock filler + non-consecutive redundancy
  const fillerBoard = normalizeStoryboard({ title: "Thận lọc máu thế nào?", scenes: [
    { start: 0, end: 15, narration: "Vì sao thận lọc được máu? Điều thú vị là cầu thận giữ lại protein trong máu.", visual: "Thận và cầu thận cận cảnh" },
    { start: 15, end: 30, narration: "Điều thú vị là ống thận tái hấp thu nước qua cơ chế thẩm thấu chọn lọc rất tinh vi.", visual: "Ống thận xoắn với dòng nước" },
    { start: 30, end: 45, narration: "Điều thú vị là cầu thận giữ lại protein trong máu nhờ màng lọc ba lớp đặc biệt.", visual: "Thận và cầu thận cận cảnh" },
    { start: 45, end: 60, narration: "Tóm lại, thận lọc máu bằng cầu thận và ống thận phối hợp nhịp nhàng mỗi ngày.", visual: "Thận toàn cảnh cùng mạch máu" },
  ]});
  const filler = reviewStoryboard(fillerBoard, { phase: "pre" });
  assert.ok(filler.issues.some((i) => i.title.includes("chuyển ý mẫu lặp lại")), filler.issues.map((i) => i.title).join(" | "));
  assert.ok(filler.issues.some((i) => i.title.includes("không liên tiếp")), filler.issues.map((i) => i.title).join(" | "));

  // analytics block: missing on post = minor; duplicate snapshot ages flagged
  const noAnalytics = reviewStoryboard(reelBoard(140, { analytics: undefined }), { phase: "post" });
  assert.ok(noAnalytics.issues.some((i) => i.title.includes("analytics tracking") && i.severity === "minor"));
  const dupSnaps = reviewStoryboard(reelBoard(140, {
    analytics: { hookType: "paradox", snapshots: [{ ageHours: 24, views: 10 }, { ageHours: 24, views: 12 }] } }), { phase: "post" });
  assert.ok(dupSnaps.issues.some((i) => i.title.includes("trùng tuổi")));
  assert.ok(!okReel.issues.some((i) => i.title.includes("analytics")));

  // long first sentence = hook tension lands late
  const slowHook = reviewStoryboard(normalizeStoryboard({ mode: "reel", title: "Gan",
    hook: { text: "Gan không đau?", visual: "Gan", payoffScene: 2 },
    scenes: [
      { start: 0, end: 20, narration: "Trong cơ thể con người có rất nhiều cơ quan khác nhau cùng phối hợp hoạt động mỗi ngày để duy trì sự sống khỏe mạnh bền vững lâu dài.", visual: "Gan" },
      { start: 20, end: 140, narration: "Tóm lại gan không đau nên bệnh gan dễ bị phát hiện muộn, hãy đi khám sớm.", visual: "Bác sĩ" },
    ] }), { phase: "pre" });
  assert.ok(slowHook.issues.some((i) => i.title.includes("Câu đầu dài")));
  pass("Reel mode 56-180s (140s regression), hook payoff validation, filler/redundancy, analytics block + snapshots, 1-2s hook proxy");
}

console.log(`\n🎉 SCIENCE QA TESTS PASSED (${passed} groups)`);
