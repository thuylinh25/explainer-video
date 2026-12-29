/**
 * explainer-video · core/qa/review.mjs
 * Scientific & Educational QA engine (deterministic, zero dependencies).
 *
 * This engine performs STRUCTURAL and HEURISTIC review of a script /
 * storyboard / subtitles: unsupported or absolute claims, undefined
 * terminology, broken cause-effect chains, scene continuity, visual vs
 * narration alignment, and educational load. It does NOT prove a claim
 * true — scientific verification still requires checking the claim
 * against a real authoritative source and recording that source.
 * Scores are review heuristics only, never proof of correctness.
 */

import { detectDomains } from "./domains.mjs";

export const SEVERITIES = ["critical", "major", "minor", "info"];

export const DIMENSIONS = [
  { id: "scientificAccuracy", labelVi: "Độ chính xác khoa học" },
  { id: "logicalConsistency", labelVi: "Nhất quán logic" },
  { id: "contentContinuity", labelVi: "Liên tục nội dung" },
  { id: "visualAccuracy", labelVi: "Độ chính xác hình ảnh" },
  { id: "narrationAlignment", labelVi: "Khớp lời đọc – hình – phụ đề" },
  { id: "educationalQuality", labelVi: "Chất lượng giáo dục" },
];

const CATEGORY_DIMENSION = {
  scientific: "scientificAccuracy",
  safety: "scientificAccuracy",
  logic: "logicalConsistency",
  continuity: "contentContinuity",
  visual: "visualAccuracy",
  alignment: "narrationAlignment",
  educational: "educationalQuality",
  retention: "educationalQuality",
  originality: "educationalQuality",
};

const SEVERITY_DEDUCTION = { critical: 25, major: 12, minor: 5, info: 1 };

/* ---------------- text utilities ---------------- */

export const normText = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();

export function splitSentences(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+(?=[A-ZÀ-Ỹ0-9"“])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function wordCount(text) {
  const m = normText(text).match(/[\p{L}\p{N}]+(?:[-/][\p{L}\p{N}]+)*/gu);
  return m ? m.length : 0;
}

const STOP = new Set(
  ("là của và trong một các được cho với khi này đó thì sẽ đã có không người " +
    "the a an and or of to in is are was were be been it its this that with for on as at by from")
    .split(" ")
);

export function contentTokens(text) {
  return new Set(
    (normText(text).match(/[\p{L}\p{N}]+/gu) || []).filter(
      (w) => w.length > 2 && !STOP.has(w)
    )
  );
}

export function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

export function fmtTime(sec) {
  if (sec == null || !Number.isFinite(sec)) return null;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

/* ---------------- input normalization ---------------- */

/**
 * Normalize any supported input into { title, learningObjectives, scenes, references }.
 * Scene: { index, id, title, start, end, narration, visual, labels[],
 *          introduces[], uses[], transition, references[] }
 */
export function normalizeStoryboard(input) {
  if (!input) return { title: "", learningObjectives: [], scenes: [], references: [] };
  const rawScenes = Array.isArray(input) ? input : input.scenes || input.shots || [];
  const scenes = rawScenes.map((s, i) => ({
    index: i + 1,
    id: s.id || `scene-${i + 1}`,
    title: s.title || s.heading || "",
    start: numOrNull(s.start ?? s.startSec ?? s.from),
    end: numOrNull(s.end ?? s.endSec ?? s.to),
    narration: String(s.narration || s.voiceover || s.script || s.text || "").trim(),
    visual: String(s.visual || s.illustration || s.image || s.description || "").trim(),
    labels: arr(s.labels || s.label),
    introduces: arr(s.introduces || s.newConcepts),
    uses: arr(s.uses || s.concepts),
    transition: String(s.transition || "").trim(),
    syncCue: String(s.syncCue || s.sync || "").trim(),
    chapter: String(s.chapter || "").trim(),
    references: arr(s.references || s.sources),
  }));
  const obj = !Array.isArray(input) && input ? input : {};
  return {
    title: obj.title || "",
    mode: normalizeMode(obj.mode || obj.format),
    hook: obj.hook || null,
    continuity: obj.continuity || null,
    originality: obj.originality || null,
    chapters: arr(obj.chapters),
    finalReview: obj.finalReview || null,
    analytics: obj.analytics || null,
    series: obj.series || null,
    learningObjectives: arr(obj.learningObjectives || obj.objectives),
    scenes,
    references: arr(obj.references),
  };
}

export const PRODUCTION_MODES = {
  shorts: { labelVi: "Shorts", minSec: 35, maxSec: 55 },
  // Sciencepedia default (Linh, 2026-12-22): concise reel under 3 minutes,
  // target 120-180s. "reel" must NOT alias to shorts — that blocked every
  // correctly-sized ~140s reel as out of the 35-55s Shorts frame.
  reel: { labelVi: "Reel", minSec: 56, maxSec: 180, targetMinSec: 120 },
  "long-form": { labelVi: "Long-form", minSec: 300, maxSec: 480 },
};
export function normalizeMode(m) {
  const k = String(m || "").toLowerCase().replace(/[ _]/g, "-");
  if (["shorts", "short"].includes(k)) return "shorts";
  if (["reel", "reels"].includes(k)) return "reel";
  if (["long-form", "longform", "long", "horizontal"].includes(k)) return "long-form";
  return null;
}
function numOrNull(v) {
  const n = Number(v);
  return v == null || v === "" || !Number.isFinite(n) ? null : n;
}
function arr(v) {
  if (!v) return [];
  return (Array.isArray(v) ? v : [v]).map((x) => (typeof x === "string" ? x : x)).filter(Boolean);
}

/** Plain script text -> scenes (one per paragraph; long paragraphs stay whole). */
export function scriptToScenes(text) {
  const paras = String(text || "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const chunks = paras.length > 1 ? paras : splitSentences(text).reduce((acc, s) => {
    if (!acc.length || wordCount(acc[acc.length - 1]) > 55) acc.push(s);
    else acc[acc.length - 1] += " " + s;
    return acc;
  }, []);
  return normalizeStoryboard(chunks.map((narration) => ({ narration })));
}

/** Parse SRT into cues [{start,end,text}] (seconds). */
export function parseSrt(srt) {
  const cues = [];
  const blocks = String(srt || "").replace(/\r/g, "").split(/\n\s*\n/);
  for (const b of blocks) {
    const m = b.match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
    if (!m) continue;
    const t = (h, mi, s, ms) => +h * 3600 + +mi * 60 + +s + +ms / 1000;
    const text = b
      .split("\n")
      .filter((l) => !/^\d+$/.test(l.trim()) && !l.includes("-->"))
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (text) cues.push({ start: t(m[1], m[2], m[3], m[4]), end: t(m[5], m[6], m[7], m[8]), text });
  }
  return cues;
}

/* ---------------- lexicons ---------------- */

const ABSOLUTES = [
  "luôn luôn", "luôn", "tất cả", "mọi trường hợp", "không bao giờ", "chắc chắn",
  "hoàn toàn", "tuyệt đối", "duy nhất", "chữa khỏi hẳn", "always", "never",
  "all cases", "every single", "guaranteed", "completely cures", "100%",
];
const QUALIFIERS = [
  "thường", "có thể", "đa số", "nhiều trường hợp", "ở nhiều người", "tùy",
  "usually", "often", "may", "can", "in many", "typically", "depends",
];
const CAUSAL = ["vì vậy", "do đó", "nên", "khiến", "gây ra", "dẫn đến", "because", "therefore", "causes", "leads to", "results in"];
const MECHANISM = ["thông qua", "bằng cách", "cơ chế", "khi ", "qua ", "nhờ", "via", "through", "by ", "mechanism", "when "];
const CONCLUSION = ["kết luận", "tóm lại", "như vậy", "in conclusion", "to summarize", "overall"];
const BRIDGE = [
  "tiếp theo", "sau đó", "trước khi", "khi đó", "nhưng", "tuy nhiên", "vì vậy",
  "để hiểu", "quay lại", "ở bước", "next", "then", "however", "but", "so ", "now",
];
const UNSAFE_MEDICAL = [
  "tự uống", "tự dùng thuốc", "ngừng thuốc", "bỏ thuốc", "không cần đi khám",
  "không cần gặp bác sĩ", "stop taking", "no need to see a doctor",
];
const DISCLAIMER = [
  "không thay thế tư vấn", "đi khám", "cấp cứu", "gặp bác sĩ", "hỏi bác sĩ",
  "not a substitute", "seek medical", "emergency", "see a doctor",
];
/** Structures that must be visible+labeled when narration names them. */
const STRUCTURES = [
  "ty thể", "mitochondri", "nhân tế bào", "nucleus", "nhiễm sắc thể", "chromosome",
  "ribosome", "màng tế bào", "cell membrane", "chạc sao chép", "replication fork",
  "lỗ nhân", "nuclear pore", "nucleotide", "dna polymerase", "rna polymerase",
  "thận", "kidney", "gan", "liver", "phổi", "lung", "tim", "heart", "não", "brain",
  "xương", "bone", "mạch máu", "blood vessel", "dây thần kinh", "nerve",
  "hố đen", "black hole", "ngân hà", "galaxy", "mảng kiến tạo", "tectonic",
];
const CLICKBAIT = [
  "chữa khỏi 100%", "bí mật động trời", "sốc", "không ai dám nói", "bác sĩ không muốn bạn biết",
  "thần dược", "khỏi hẳn sau", "secret cure", "doctors don't want", "shocking secret", "miracle cure",
];
const HOOK_SIGNALS = ["?", "vì sao", "tại sao", "thế nào", "điều gì", "nếu ", "nghịch lý", "why", "how", "what if"];
const GENERIC_OPENING = ["xin chào", "chào mừng", "welcome", "hôm nay chúng ta sẽ tìm hiểu", "today we will learn"];
const JARGON = [
  "phosphoryl hóa", "ubiquitin", "apoptosis", "cytokine", "interleukin", "angiogenesis",
  "epigenetic", "methyl hóa", "transposon", "telomere", "ribonucleoprotein",
  "phosphorylation", "ubiquitination", "cytokines", "epigenetics", "methylation",
];
const GENERIC_PATTERNS = [
  "bạn có biết", "trong thế giới ngày nay", "hãy cùng khám phá", "điều thú vị là",
  "không chỉ vậy mà còn", "chắc hẳn ai cũng", "did you know", "in today's world",
  "let's dive in", "without further ado", "game changer", "unlock the secrets",
];
/** Stock transition filler: harmless once, a template tell when repeated. */
const FILLER_PHRASES = [
  "điều thú vị là", "không chỉ vậy mà còn", "không chỉ vậy", "có thể nói rằng",
  "nói cách khác", "thực tế là", "bên cạnh đó", "ngoài ra",
  "it's worth noting", "in fact", "moreover", "furthermore", "needless to say",
];
const MISLEADING_MOTION = [
  "bay xuyên qua", "xuyên qua tường", "dịch chuyển tức thời", "teleport",
  "phóng to vô hạn", "zoom vô hạn", "không trọng lực trong cơ thể",
];

/* ---------------- issue factory ---------------- */

function makeIssue({ scene, category, severity, title, explanation, correction, replacement }) {
  const where = scene
    ? `Cảnh ${scene.index}${scene.start != null ? ` (${fmtTime(scene.start)}${scene.end != null ? "–" + fmtTime(scene.end) : ""})` : ""}`
    : "Toàn video";
  return {
    sceneIndex: scene ? scene.index : null,
    timestamp: scene && scene.start != null ? fmtTime(scene.start) : null,
    location: where,
    category,
    dimension: CATEGORY_DIMENSION[category] || "educationalQuality",
    severity,
    title,
    explanation,
    correction,
    replacement: replacement || "",
    revisionPrompt:
      `Sửa ${where.toLowerCase()} của video explainer: ${title}. ` +
      `${correction} ` +
      (replacement ? `Nội dung thay thế gợi ý: "${replacement}" ` : "") +
      `Giữ nguyên giọng đọc, phong cách hình và các cảnh còn lại; sau khi sửa chạy lại QA khoa học (pre + post) và báo cáo phần đã đổi.`,
  };
}

/* ---------------- main review ---------------- */

/**
 * Review a normalized storyboard.
 * options: { phase: "pre"|"post", maxSceneSeconds=20, references=[],
 *            subtitleCues=null, videoMeta=null, inspectionScope }
 */
export function reviewStoryboard(board, options = {}) {
  const phase = options.phase || "pre";
  const maxSceneSeconds = options.maxSceneSeconds ?? 20;
  const scenes = board.scenes || [];
  const references = [...(board.references || []), ...(options.references || [])];
  const issues = [];
  const fullText = scenes.map((s) => `${s.title} ${s.narration} ${s.visual}`).join("\n");
  const domains = detectDomains(fullText);
  const domainIds = new Set(domains.map((d) => d.id));

  if (!scenes.length) {
    issues.push(makeIssue({
      category: "continuity", severity: "critical",
      title: "Không có cảnh/kịch bản để review",
      explanation: "Đầu vào không chứa cảnh nào; không thể kiểm chứng nội dung.",
      correction: "Cung cấp kịch bản hoặc storyboard có lời đọc từng cảnh.",
    }));
  }

  /* --- references hygiene: never fabricate, flag incomplete --- */
  for (const ref of references) {
    if (typeof ref === "string") {
      if (ref.trim().length < 12) {
        issues.push(makeIssue({
          category: "scientific", severity: "minor",
          title: `Tham chiếu quá sơ sài: "${ref}"`,
          explanation: "Không đủ thông tin để người khác tìm lại nguồn (tác giả/tổ chức, tiêu đề, năm hoặc URL).",
          correction: "Bổ sung chi tiết truy xuất được của nguồn thật đã đọc; không bịa trích dẫn.",
        }));
      }
    } else if (ref && typeof ref === "object") {
      const missing = ["title", "publisher"].filter((k) => !ref[k] && !ref.author && !ref.url);
      if (!ref.title || (!ref.publisher && !ref.author && !ref.url)) {
        issues.push(makeIssue({
          category: "scientific", severity: "minor",
          title: "Tham chiếu thiếu trường truy xuất",
          explanation: `Tham chiếu ${JSON.stringify(ref).slice(0, 120)} thiếu tiêu đề hoặc nhà xuất bản/tác giả/URL (${missing.join(", ")}).`,
          correction: "Ghi đủ tiêu đề + tổ chức/tác giả + năm/URL của nguồn thật.",
        }));
      }
    }
  }

  /* --- per-scene checks --- */
  const definedAt = new Map(); // term -> first scene index where defined/introduced
  const firstUseAt = new Map();
  const acronymExpansions = new Map();

  scenes.forEach((scene, i) => {
    const text = scene.narration;
    const low = normText(text);
    const sentences = splitSentences(text);

    // timing sanity + max illustration duration
    if (scene.start != null && scene.end != null) {
      if (scene.end <= scene.start) {
        issues.push(makeIssue({ scene, category: "continuity", severity: "major",
          title: "Mốc thời gian cảnh không hợp lệ",
          explanation: `Cảnh bắt đầu ${fmtTime(scene.start)} nhưng kết thúc ${fmtTime(scene.end)}.`,
          correction: "Sửa mốc bắt đầu/kết thúc theo audio thật." }));
      } else if (maxSceneSeconds && scene.end - scene.start > maxSceneSeconds) {
        issues.push(makeIssue({ scene, category: "visual", severity: "major",
          title: `Một minh họa kéo dài ${(scene.end - scene.start).toFixed(1)} giây (>${maxSceneSeconds} giây)`,
          explanation: "Ảnh minh họa đứng quá lâu làm người xem mất liên kết hình–lời và giảm chú ý.",
          correction: `Chia thành các cảnh phụ ≤${maxSceneSeconds} giây, đổi minh họa hoặc góc/crop, nhãn bám cấu trúc.` }));
      }
      const prev = scenes[i - 1];
      if (prev && prev.end != null && scene.start < prev.end - 0.05) {
        issues.push(makeIssue({ scene, category: "continuity", severity: "major",
          title: "Cảnh chồng lấn thời gian với cảnh trước",
          explanation: `Cảnh trước kết thúc ${fmtTime(prev.end)}, cảnh này bắt đầu ${fmtTime(scene.start)}.`,
          correction: "Căn lại timeline theo mốc im lặng/audio thật, không chia đều." }));
      }
    }

    // missing visual in pre-generation storyboard
    if (phase === "pre" && scenes.length > 1 && !scene.visual && !scene.labels.length) {
      issues.push(makeIssue({ scene, category: "visual", severity: "major",
        title: "Cảnh chưa có mô tả hình minh họa",
        explanation: "Không thể kiểm tra khớp hình–lời trước render nếu cảnh không mô tả hình/nhãn.",
        correction: "Bổ sung mô tả minh họa + nhãn chính gắn sát cấu trúc cho cảnh này trong mockup." }));
    }

    for (const sent of sentences) {
      const sLow = normText(sent);
      const hasNumber = /\d/.test(sent);
      const qualified = QUALIFIERS.some((q) => sLow.includes(q));

      // numeric claim without any recorded source
      if (hasNumber && !references.length && !scene.references.length) {
        issues.push(makeIssue({ scene, category: "scientific", severity: "major",
          title: "Khẳng định có số liệu nhưng chưa ghi nguồn",
          explanation: `Câu "${sent.slice(0, 140)}" chứa số liệu mà storyboard không ghi nguồn kiểm chứng.`,
          correction: "Kiểm chứng số liệu ở nguồn thẩm quyền của lĩnh vực, ghi tham chiếu thật (tổ chức, tiêu đề, năm/URL); nếu không tìm được nguồn, bỏ hoặc làm mềm số liệu.",
          replacement: sent.replace(/\d[\d.,]*\s*(%|lần|năm|ngày|giờ|phút|giây|km|m|kg|mg)?/g, "một phần đáng kể") }));
      }

      // absolute claims
      const abs = ABSOLUTES.find((a) => sLow.includes(a));
      if (abs && !qualified) {
        issues.push(makeIssue({ scene, category: "scientific", severity: "major",
          title: `Khẳng định tuyệt đối ("${abs}") chưa được làm mềm`,
          explanation: `Câu "${sent.slice(0, 140)}" nói như đúng mọi trường hợp; khoa học hiếm khi tuyệt đối như vậy.`,
          correction: "Thêm phạm vi/điều kiện: 'ở nhiều người', 'thường', 'có thể', 'tùy loại/giai đoạn', hoặc dẫn nguồn cho khẳng định mạnh.",
          replacement: sent.replace(new RegExp(abs, "i"), "thường") }));
      }

      // unsafe medical advice
      if (domainIds.has("medicine") && UNSAFE_MEDICAL.some((u) => sLow.includes(u))) {
        issues.push(makeIssue({ scene, category: "safety", severity: "critical",
          title: "Lời khuyên y tế nguy hiểm",
          explanation: `Câu "${sent.slice(0, 140)}" có thể khiến người xem tự dùng/ngừng thuốc hoặc trì hoãn đi khám.`,
          correction: "Bỏ lời khuyên tự điều trị; thay bằng hướng dẫn gặp bác sĩ/cấp cứu khi có dấu hiệu nguy hiểm.",
          replacement: "Không tự dùng hay ngừng thuốc; hãy trao đổi với bác sĩ điều trị, và đi cấp cứu ngay khi có dấu hiệu nguy hiểm." }));
      }

      // dosage specifics
      if (domainIds.has("medicine") && /\d+\s*(mg|mcg|µg|ml|viên|liều\/ngày)/i.test(sent)) {
        issues.push(makeIssue({ scene, category: "safety", severity: "critical",
          title: "Nêu liều lượng thuốc cụ thể",
          explanation: `Câu "${sent.slice(0, 140)}" nêu liều cụ thể trong video giáo dục phổ thông.`,
          correction: "Bỏ liều cụ thể; chỉ giải thích cơ chế và khuyên hỏi bác sĩ/dược sĩ." }));
      }

      // causal claim without mechanism
      const causal = CAUSAL.find((c) => sLow.includes(c));
      if (causal && !MECHANISM.some((m) => sLow.includes(m)) && wordCount(sent) > 8) {
        issues.push(makeIssue({ scene, category: "logic", severity: "minor",
          title: "Quan hệ nhân–quả chưa nêu cơ chế",
          explanation: `Câu "${sent.slice(0, 140)}" khẳng định nhân quả nhưng chưa nói qua cơ chế/bước trung gian nào.`,
          correction: "Thêm một câu cầu nối cơ chế: A tác động lên B qua bước nào, rồi mới tới hệ quả." }));
      }

      // long sentence / cognitive load
      if (wordCount(sent) > 34) {
        issues.push(makeIssue({ scene, category: "educational", severity: "minor",
          title: `Câu quá dài (${wordCount(sent)} từ)`,
          explanation: `Câu "${sent.slice(0, 140)}…" dồn nhiều ý, khó theo khi nghe một lần.`,
          correction: "Tách thành câu ngắn, một ý nhân quả mỗi câu; thuật ngữ giải thích plain ngay lần đầu." }));
      }
    }

    // acronym first use without expansion
    const acronyms = [...new Set((text.match(/\b[A-Z]{2,}(?:-[A-Z0-9]+)?\b/g) || []))];
    for (const ac of acronyms) {
      if (!firstUseAt.has(ac)) {
        firstUseAt.set(ac, scene.index);
        const expanded =
          low.includes(`(${ac.toLowerCase()})`) ||
          new RegExp(`${ac}\\s*\\(`).test(text) ||
          sentences.some((s) => s.includes(ac) && /(là|viết tắt|stands for|means)/i.test(s));
        if (!expanded && !["DNA", "RNA", "MRNA"].includes(ac)) {
          issues.push(makeIssue({ scene, category: "educational", severity: "major",
            title: `Thuật ngữ viết tắt "${ac}" chưa được giải thích ở lần đầu`,
            explanation: "Người xem phổ thông không biết viết tắt này nghĩa là gì khi nó xuất hiện.",
            correction: `Viết đầy đủ + giải thích plain một cụm ngắn ngay lần đầu nhắc ${ac}, sau đó mới dùng viết tắt.` }));
        }
      }
      const exp = text.match(new RegExp(`([\\p{L} ]{4,60})\\s*\\(${ac}\\)`, "u"));
      if (exp) {
        const key = normText(exp[1]);
        if (acronymExpansions.has(ac) && acronymExpansions.get(ac) !== key) {
          issues.push(makeIssue({ scene, category: "logic", severity: "major",
            title: `Viết tắt "${ac}" được mở rộng không nhất quán`,
            explanation: `"${acronymExpansions.get(ac)}" ở cảnh trước nhưng "${key}" ở cảnh này.`,
            correction: "Thống nhất một cách gọi cho thuật ngữ trong toàn video." }));
        }
        acronymExpansions.set(ac, key);
      }
    }

    // concept introduced/used bookkeeping
    for (const c of scene.introduces) definedAt.set(normText(c), scene.index);
    for (const c of scene.uses) {
      const key = normText(c);
      if (!definedAt.has(key)) {
        issues.push(makeIssue({ scene, category: "continuity", severity: "major",
          title: `Khái niệm "${c}" được dùng trước khi giới thiệu`,
          explanation: "Storyboard khai báo cảnh dùng khái niệm này nhưng chưa cảnh nào trước đó giới thiệu nó.",
          correction: `Thêm định nghĩa plain cho "${c}" ở cảnh trước hoặc ngay đầu cảnh này, kèm nhãn trên hình.` }));
      }
    }
    // definition pattern "X là ..." registers a definition
    for (const m of text.matchAll(/([\p{L}][\p{L} ]{2,30}?)\s+là\s+/gu)) {
      const term = normText(m[1]).split(" ").slice(-3).join(" ");
      if (!definedAt.has(term)) definedAt.set(term, scene.index);
    }

    /* visual vs narration alignment */
    const visualText = normText(`${scene.visual} ${scene.labels.join(" ")}`);
    if (scene.visual || scene.labels.length) {
      for (const st of STRUCTURES) {
        const inNarration = low.includes(st);
        const inVisual = visualText.includes(st);
        if (inNarration && !inVisual) {
          issues.push(makeIssue({ scene, category: "alignment", severity: "major",
            title: `Lời đọc nhắc "${st}" nhưng hình/nhãn không có cấu trúc này`,
            explanation: "Người xem nghe tên cấu trúc nhưng không thấy nó được chỉ ra — lỗi gắn nhãn chay lên hình gần nhất.",
            correction: `Vẽ đúng cấu trúc "${st}", nhãn nhỏ gắn sát với đường chỉ chạm đúng cấu trúc, xuất hiện đúng lúc lời đọc nhắc tới.` }));
        } else if (inVisual && !inNarration && scene.labels.some((l) => normText(l).includes(st))) {
          issues.push(makeIssue({ scene, category: "alignment", severity: "minor",
            title: `Nhãn "${st}" xuất hiện nhưng lời đọc không gọi tên`,
            explanation: "Cấu trúc nổi bật có nhãn mà lời đọc không nhắc khiến người xem tự hỏi đó là gì.",
            correction: `Thêm một cụm ngắn gọi tên "${st}" trong lời đọc, hoặc bỏ nhãn nếu không thuộc ý của cảnh.` }));
        }
      }
      const motion = MISLEADING_MOTION.find((m) => visualText.includes(m));
      if (motion) {
        issues.push(makeIssue({ scene, category: "visual", severity: "major",
          title: `Chuyển động gây hiểu sai khoa học ("${motion}")`,
          explanation: "Mô tả hình chứa chuyển động không thể xảy ra như trình bày thật.",
          correction: "Đổi chuyển động đúng cơ chế thật, hoặc ghi rõ trên hình là sơ đồ tượng trưng/không theo tỉ lệ." }));
      }
    }

    // educational load per scene
    if (wordCount(text) > 110) {
      issues.push(makeIssue({ scene, category: "educational", severity: "minor",
        title: `Cảnh dồn ${wordCount(text)} từ lời đọc`,
        explanation: "Một cảnh quá nhiều ý làm tăng tải nhận thức và khó khớp hình.",
        correction: "Chia cảnh theo ý nhân quả, mỗi cảnh một ý chính, minh họa ≤20 giây." }));
    }
    if (scene.introduces.length > 4) {
      issues.push(makeIssue({ scene, category: "educational", severity: "minor",
        title: `Giới thiệu ${scene.introduces.length} khái niệm mới trong một cảnh`,
        explanation: "Quá nhiều khái niệm mới cùng lúc khiến người xem không kịp gắn với hình.",
        correction: "Giới thiệu tối đa 2–3 khái niệm mới mỗi cảnh, khái niệm phụ để nhãn nhỏ không đọc thành lời." }));
    }
  });

  /* --- continuity between consecutive scenes --- */
  for (let i = 1; i < scenes.length; i++) {
    const prev = scenes[i - 1];
    const cur = scenes[i];
    const sim = jaccard(contentTokens(prev.narration), contentTokens(cur.narration));
    if (sim > 0.62 && wordCount(cur.narration) > 12) {
      issues.push(makeIssue({ scene: cur, category: "continuity", severity: "major",
        title: "Cảnh lặp lại nội dung cảnh trước",
        explanation: `Độ trùng lặp từ khóa ${(sim * 100).toFixed(0)}% với cảnh ${prev.index}; người xem nghe lại cùng một ý.`,
        correction: "Cắt phần lặp, hoặc biến cảnh này thành bước nhân quả tiếp theo với minh họa mới." }));
    } else if (sim < 0.03 && wordCount(prev.narration) > 15 && wordCount(cur.narration) > 15) {
      const hasBridge =
        BRIDGE.some((b) => normText(cur.narration).startsWith(b) || normText(cur.transition).includes(b)) ||
        cur.transition.length > 0;
      if (!hasBridge) {
        issues.push(makeIssue({ scene: cur, category: "continuity", severity: "minor",
          title: "Chuyển cảnh thiếu cầu nối",
          explanation: `Cảnh ${cur.index} gần như không chia sẻ khái niệm nào với cảnh ${prev.index} và không có câu chuyển.`,
          correction: "Thêm một câu cầu nối nhân quả/thời gian nối ý cảnh trước sang cảnh này." }));
      }
    }
  }

  /* --- conclusion must follow from content --- */
  if (scenes.length >= 3) {
    const last = scenes[scenes.length - 1];
    const earlier = contentTokens(scenes.slice(0, -1).map((s) => s.narration).join(" "));
    const lastTokens = contentTokens(last.narration);
    const overlap = [...lastTokens].filter((t) => earlier.has(t)).length;
    const hasConclusionWord = CONCLUSION.some((c) => normText(last.narration).includes(c));
    if (hasConclusionWord && lastTokens.size > 6 && overlap / lastTokens.size < 0.25) {
      issues.push(makeIssue({ scene: last, category: "logic", severity: "major",
        title: "Kết luận chứa khái niệm chưa từng được giải thích",
        explanation: "Phần kết nhắc nhiều từ khóa không xuất hiện trong các cảnh trước — kết luận không suy ra từ nội dung đã trình bày.",
        correction: "Kết luận chỉ tóm tắt chuỗi nhân quả đã giải thích; khái niệm mới phải được giới thiệu ở cảnh thân bài." }));
    }
    if (!hasConclusionWord && scenes.length >= 5) {
      issues.push(makeIssue({ scene: last, category: "educational", severity: "minor",
        title: "Thiếu cảnh kết luận/tóm tắt chuỗi nhân quả",
        explanation: "Video dài kết thúc đột ngột, người xem không được nhắc lại mạch chính.",
        correction: "Thêm cảnh cuối tóm tắt chuỗi nhân quả một câu và ý nghĩa thực tế." }));
    }
  }

  /* --- medical disclaimer --- */
  if (domainIds.has("medicine")) {
    const hasDisclaimer = DISCLAIMER.some((d) => normText(fullText).includes(d));
    if (!hasDisclaimer) {
      issues.push(makeIssue({ category: "safety", severity: "major",
        title: "Video y khoa thiếu cảnh báo an toàn",
        explanation: "Không thấy dấu hiệu cảnh báo, hướng dẫn đi khám/cấp cứu hay dòng không thay thế tư vấn y tế.",
        correction: "Thêm cảnh/khối cảnh báo riêng: dấu hiệu nguy hiểm, đi khám sớm/cấp cứu, không tự dùng thuốc, nguồn kiểm chứng." }));
    }
  }

  /* --- comprehensibility == accuracy; engagement without clickbait ---
   * Linh's standing priorities (2026-12-21): plain comprehensibility ranks
   * EQUAL to scientific accuracy, and hook/pacing/curiosity/retention are
   * first-class requirements — but never via misleading clickbait. */
  if (scenes.length) {
    const first = scenes[0];
    const firstLow = normText(`${board.title} ${first.title} ${first.narration}`);
    if (GENERIC_OPENING.some((g) => normText(first.narration).startsWith(g))) {
      issues.push(makeIssue({ scene: first, category: "educational", severity: "major",
        title: "Mở đầu chào hỏi chung chung, không có hook",
        explanation: "3 giây đầu quyết định giữ chân; mở đầu kiểu 'chào mừng/hôm nay chúng ta sẽ tìm hiểu' không tạo tò mò.",
        correction: "Mở thẳng bằng câu hỏi cơ chế, nghịch lý hoặc tương phản khỏe/bệnh thấy ngay trên hình; định nghĩa sớm ngay sau hook." }));
    } else if (!HOOK_SIGNALS.some((h) => firstLow.includes(h))) {
      issues.push(makeIssue({ scene: first, category: "educational", severity: "minor",
        title: "Hook mở đầu chưa rõ câu hỏi/tò mò",
        explanation: "Cảnh đầu chưa có câu hỏi, nghịch lý hay tương phản để người xem muốn xem tiếp.",
        correction: "Đặt câu hỏi 'vì sao/thế nào' hoặc tương phản trực quan ở cảnh đầu, trả lời dần theo chuỗi nhân quả." }));
    }
    const titleLow = normText(board.title);
    const bait = CLICKBAIT.find((c) => titleLow.includes(c) || normText(first.narration).includes(c));
    if (bait) {
      issues.push(makeIssue({ scene: first, category: "scientific", severity: "major",
        title: `Clickbait gây hiểu sai ("${bait}")`,
        explanation: "Tiêu đề/hook hứa hẹn vượt quá nội dung khoa học thật — giữ chân bằng tò mò thật, không bằng hứa hẹn sai.",
        correction: "Đổi tiêu đề thành câu hỏi cơ chế trung thực mà video trả lời trọn vẹn; bỏ hứa hẹn chữa khỏi/bí mật/sốc." }));
    }
    // pacing: long narration without visual change markers
    scenes.forEach((scene) => {
      if (wordCount(scene.narration) > 75 && !scene.transition) {
        issues.push(makeIssue({ scene, category: "educational", severity: "minor",
          title: "Nhịp cảnh chậm: lời dài, ít điểm đổi hình",
          explanation: "Cảnh dài không điểm chuyển hình/câu hỏi giữ nhịp dễ làm người xem rời đi giữa chừng.",
          correction: "Chia nhịp 3,5–5 giây đổi điểm nhấn hình/camera, cảnh minh họa ≤20 giây, mỗi đoạn một ý nhân quả." }));
      }
      const jargonHits = JARGON.filter((j) => normText(scene.narration).includes(j));
      const definedHere = /(là|nghĩa là|tức là|means|is called)/i.test(scene.narration);
      if (jargonHits.length >= 2 && !definedHere) {
        issues.push(makeIssue({ scene, category: "educational", severity: "major",
          title: `Dày thuật ngữ khó chưa giải thích plain (${jargonHits.join(", ")})`,
          explanation: "Dễ hiểu ngang chính xác: thuật ngữ chuyên sâu dồn dập không giải thích khiến người xem phổ thông mất mạch.",
          correction: "Giữ tối đa một thuật ngữ chính mỗi cảnh, giải thích plain ngay lần đầu kèm nhãn trên hình; thuật ngữ phụ để nhãn nhỏ không đọc." }));
      }
    });
    // curiosity loop must pay off: opening question answered by conclusion overlap
    if (firstLow.includes("?") && scenes.length >= 3) {
      const qTokens = contentTokens(`${board.title} ${first.narration}`);
      const bodyTokens = contentTokens(scenes.slice(1).map((s) => s.narration).join(" "));
      const answered = [...qTokens].filter((t) => bodyTokens.has(t)).length;
      if (qTokens.size > 4 && answered / qTokens.size < 0.3) {
        issues.push(makeIssue({ category: "educational", severity: "major",
          title: "Câu hỏi hook không được trả lời trong thân bài",
          explanation: "Hook tạo tò mò nhưng nội dung sau đó không quay lại trả lời — dạng clickbait mềm, mất niềm tin.",
          correction: "Trả lời trực tiếp câu hỏi mở đầu theo chuỗi nhân quả và nhắc lại đáp án ở cảnh kết." }));
      }
    }
  }

  /* --- learning objectives coverage --- */
  for (const obj of board.learningObjectives || []) {
    const objTokens = contentTokens(obj);
    const covered = [...objTokens].filter((t) => normText(fullText).includes(t)).length;
    if (objTokens.size && covered / objTokens.size < 0.4) {
      issues.push(makeIssue({ category: "educational", severity: "major",
        title: `Mục tiêu học tập chưa được bao phủ: "${obj}"`,
        explanation: "Từ khóa của mục tiêu hầu như không xuất hiện trong kịch bản.",
        correction: "Thêm cảnh đạt mục tiêu này hoặc bỏ mục tiêu khỏi cam kết của video." }));
    }
  }

  /* --- subtitle vs script alignment (post) --- */
  if (options.subtitleCues?.length && scenes.length) {
    const subText = options.subtitleCues.map((c) => c.text).join(" ");
    const sim = jaccard(contentTokens(subText), contentTokens(scenes.map((s) => s.narration).join(" ")));
    if (sim < 0.55) {
      issues.push(makeIssue({ category: "alignment", severity: "major",
        title: "Phụ đề lệch đáng kể so với kịch bản",
        explanation: `Độ trùng lặp từ khóa phụ đề–kịch bản chỉ ${(sim * 100).toFixed(0)}%; phụ đề phải nguyên văn lời đọc.`,
        correction: "Căn lại phụ đề nguyên văn theo mốc im lặng thật trong audio, kèm bảng audit cue." }));
    }
    const longCue = options.subtitleCues.find((c) => c.end - c.start > 8);
    if (longCue) {
      issues.push(makeIssue({ category: "alignment", severity: "minor",
        title: `Cue phụ đề đứng yên ${(longCue.end - longCue.start).toFixed(1)} giây`,
        explanation: `Cue tại ${fmtTime(longCue.start)} quá dài; phụ đề nên đổi theo cụm lời đọc.`,
        correction: "Chia cue ngắn nguyên văn, đổi theo lời đọc." }));
    }
  }

  /* --- video duration vs storyboard (post) --- */
  if (options.videoMeta?.durationSec && scenes.length) {
    const plannedEnd = Math.max(...scenes.map((s) => s.end || 0));
    if (plannedEnd > 0 && Math.abs(options.videoMeta.durationSec - plannedEnd) > Math.max(3, plannedEnd * 0.08)) {
      issues.push(makeIssue({ category: "alignment", severity: "major",
        title: "Thời lượng video lệch storyboard",
        explanation: `Video dài ${options.videoMeta.durationSec.toFixed(1)}s nhưng storyboard kết thúc ở ${plannedEnd.toFixed(1)}s.`,
        correction: "Kiểm tra cảnh bị cắt/thừa và căn lại timeline theo audio thật." }));
    }
  }


  /* --- production mode, hook, continuity, originality, final review ---
   * SHORTS 35-55s (ordered only) / REEL 56-180s, target 120-180s (default) /
   * LONG-FORM 300-480s (production-modes.md). Mode comes from storyboard.mode
   * or options.mode; undeclared mode keeps legacy behaviour (no duration
   * gate) so existing Sciencepedia reels still pass. */
  const mode = normalizeMode(options.mode) || board.mode || null;
  const plannedDuration = scenes.length ? Math.max(...scenes.map((x) => x.end || 0)) : 0;
  if (mode && PRODUCTION_MODES[mode]) {
    const { labelVi, minSec, maxSec, targetMinSec } = PRODUCTION_MODES[mode];
    const dur = options.videoMeta?.durationSec || plannedDuration;
    if (dur && (dur < minSec || dur > maxSec)) {
      // Reel over the <180s cap breaks a standing rule (major); reel under
      // 56s is probably a mis-declared Shorts cut — confirm, don't block.
      const severity = mode === "reel" && dur < minSec ? "minor" : "major";
      issues.push(makeIssue({ category: "retention", severity,
        title: `Thời lượng ${dur.toFixed(1)} giây ngoài khung ${labelVi} (${minSec}–${maxSec} giây)`,
        explanation: `Chế độ ${labelVi} yêu cầu ${minSec}–${maxSec} giây; bản hiện tại ${dur.toFixed(1)} giây.`,
        correction: mode === "shorts"
          ? "Cắt nhánh phụ/viết lại súc tích về 35–55 giây, không tăng tốc giọng; chủ đề quá rộng thì tách series hoặc chuyển long-form."
          : mode === "reel"
            ? dur > maxSec
              ? "Reel phải dưới 180 giây: cắt nhánh phụ, tách series hoặc chuyển long-form; không tăng tốc giọng, không rút xuống khung Shorts 35–55 giây nếu Linh không ra lệnh."
              : "Dưới 56 giây là khung Shorts — chỉ dùng khi Linh ra lệnh rõ cho video này; nếu là reel mặc định, khai báo lại mode hoặc bổ sung beat tiến triển thật (không đệm filler)."
            : "Bổ sung cơ chế/bằng chứng/giới hạn theo chương để đạt 5–8 phút, hoặc chuyển xuống Shorts nếu chỉ có một câu hỏi." }));
    } else if (mode === "reel" && dur && targetMinSec && dur < targetMinSec) {
      issues.push(makeIssue({ category: "retention", severity: "info",
        title: `Reel ${dur.toFixed(1)} giây dưới dải mặc định 120–180 giây`,
        explanation: "Cơ chế kết thúc sớm một cách trung thực thì giữ nguyên; ghi nhận để đối chiếu analytics cùng dải thời lượng, không phải lỗi.",
        correction: "Không đệm filler để đạt 120 giây; chỉ bổ sung beat nếu còn bước nhân quả chưa giải thích." }));
    }
    if (mode === "long-form" && !(board.chapters || []).length && !scenes.some((x) => x.chapter)) {
      issues.push(makeIssue({ category: "continuity", severity: "major",
        title: "Long-form chưa khai báo chương (chapters)",
        explanation: "Video 5–8 phút cần chương có câu hỏi phụ và cầu nối, không phải một mạch phẳng.",
        correction: "Khai báo chapters[] (title/start/question) hoặc chapter cho từng cảnh, mỗi chương một bước nhân quả." }));
    }
    if (mode === "shorts" && scenes.length > 8) {
      issues.push(makeIssue({ category: "retention", severity: "minor",
        title: `Shorts có ${scenes.length} cảnh — nhịp có thể quá vụn`,
        explanation: "Shorts 35–55 giây thường 4–8 cảnh/beat; quá nhiều cảnh làm loãng một câu hỏi cốt lõi.",
        correction: "Gộp beat phụ, giữ một câu hỏi khoa học duy nhất và payoff rõ ở cuối." }));
    }
  }
  if (scenes.length && (mode || board.hook)) {
    const first = scenes[0];
    if (!board.hook || !(board.hook.text || board.hook.visual)) {
      issues.push(makeIssue({ scene: first, category: "retention", severity: "major",
        title: "Chưa khai báo hook 1–3 giây",
        explanation: "Storyboard không ghi hook {text, visual, payoffScene}; không kiểm chứng được mở đầu giữ chân.",
        correction: "Khai báo hook nghịch lý/câu hỏi cơ chế thấy ngay khung đầu, trả lời ở kết luận; không chào hỏi, không clickbait." }));
    } else if (first.start != null && first.start > 3) {
      issues.push(makeIssue({ scene: first, category: "retention", severity: "major",
        title: `Hook bắt đầu muộn (${first.start.toFixed(1)} giây > 3 giây)`,
        explanation: "Hook phải nằm trong 1–3 giây đầu, khung đầu đã rõ chủ thể + câu hỏi.",
        correction: "Đưa nghịch lý/câu hỏi lên khung đầu; bỏ màn mở đầu chào hỏi/logo." }));
    }
    // 1-2s hook test proxies (retention-hooks.md §4; craft heuristics,
    // not platform thresholds): tension must land in the first sentence.
    const firstSentence = splitSentences(first.narration)[0] || "";
    if (firstSentence && wordCount(firstSentence) > 18) {
      issues.push(makeIssue({ scene: first, category: "retention", severity: "minor",
        title: `Câu đầu dài ${wordCount(firstSentence)} từ — nghịch lý/câu hỏi đến muộn`,
        explanation: "Kiểm tra hook 1–2 giây: câu đầu quá dài thì điểm căng thẳng nằm ngoài cửa sổ quyết định vuốt/xem.",
        correction: "Rút câu đầu còn nghịch lý/câu hỏi cốt lõi (heuristics ≤18 từ); định nghĩa plain đặt ngay sau hook." }));
    }
    if (board.hook?.text && wordCount(board.hook.text) > 16) {
      issues.push(makeIssue({ scene: first, category: "retention", severity: "minor",
        title: `Hook text dài ${wordCount(board.hook.text)} từ`,
        explanation: "Hook khai báo quá dài để đọc/hiểu trong 1–3 giây đầu kèm hình.",
        correction: "Rút hook còn một nghịch lý/câu hỏi ngắn (heuristics ≤16 từ), khớp tiêu đề và payoff." }));
    }
    // Hook payoff must be declared, exist, carry the hook's key terms, and
    // not finish before the midpoint (retention-hooks.md §5).
    if (board.hook && (board.hook.text || board.hook.visual)) {
      const payoffScene = board.hook.payoffScene;
      if (payoffScene == null) {
        issues.push(makeIssue({ category: "retention", severity: "minor",
          title: "Hook chưa khai báo payoffScene",
          explanation: "Không ghi cảnh trả lời hook thì không kiểm chứng được payoff timing và analytics không nối được payoffAtSec.",
          correction: "Khai báo hook.payoffScene là cảnh kết luận trả lời trực tiếp hook, nằm ở đoạn cuối video." }));
      } else if (!Number.isInteger(payoffScene) || payoffScene < 1 || payoffScene > scenes.length) {
        issues.push(makeIssue({ category: "retention", severity: "major",
          title: `hook.payoffScene=${payoffScene} không tồn tại (video có ${scenes.length} cảnh)`,
          explanation: "Cảnh payoff khai báo nằm ngoài storyboard — hook hứa một đáp án không có trong video.",
          correction: "Sửa payoffScene thành cảnh thật trả lời hook, hoặc viết thêm cảnh payoff đó." }));
      } else {
        const payoff = scenes[payoffScene - 1];
        const hookTokens = contentTokens(`${board.title} ${board.hook.text || ""}`);
        const payoffTokens = contentTokens(payoff.narration);
        if (hookTokens.size > 3 && ![...hookTokens].some((t) => payoffTokens.has(t))) {
          issues.push(makeIssue({ scene: payoff, category: "retention", severity: "minor",
            title: "Cảnh payoff không nhắc lại từ khóa của hook",
            explanation: `Cảnh ${payoffScene} được khai báo là payoff nhưng không chứa từ khóa nào của hook/tiêu đề — người xem khó nhận ra câu hỏi đã được trả lời.`,
            correction: "Nhắc lại trực tiếp nghịch lý/câu hỏi mở đầu kèm đáp án ở cảnh payoff, chỉ dùng khái niệm đã giải thích." }));
        }
        if (plannedDuration > 0 && payoff.end != null && payoff.end < plannedDuration * 0.5) {
          issues.push(makeIssue({ scene: payoff, category: "retention", severity: "minor",
            title: "Payoff kết thúc trước nửa video",
            explanation: `Payoff xong ở ${fmtTime(payoff.end)} trong video ${plannedDuration.toFixed(0)} giây; phần còn lại không còn lý do để xem tiếp.`,
            correction: "Đưa payoff chính về đoạn cuối (10–15% cuối), giữa video chỉ payoff từng phần; phần sau payoff chỉ còn câu hỏi bình luận." }));
        }
      }
    }
  }
  if (scenes.length > 1 && mode && !board.continuity) {
    issues.push(makeIssue({ category: "visual", severity: "major",
      title: "Chưa có continuity bible (chủ thể/môi trường/ánh sáng/bảng màu)",
      explanation: "Không khóa nhận diện hình giữa các cảnh thì chủ thể, môi trường và ánh sáng dễ trôi lệch.",
      correction: "Khai báo continuity {subject, environment, lighting, palette, camera, typography} và dùng nguyên văn mọi cảnh." }));
  }
  if (scenes.length && mode && !board.originality) {
    issues.push(makeIssue({ category: "originality", severity: "major",
      title: "Chưa khai báo giá trị giáo dục gốc (originality)",
      explanation: "Chưa nêu đóng góp riêng của video (ẩn dụ đúng cơ chế, ví dụ, đối chứng, sửa hiểu lầm) — dễ thành nội dung mẫu hàng loạt.",
      correction: "Khai báo originality {contribution, analogy, notReused} và bảo đảm thân bài thật sự giao đóng góp đó." }));
  }
  // generic / mass-produced AI patterns + repeated visuals
  scenes.forEach((scene) => {
    const hit = GENERIC_PATTERNS.find((g) => normText(scene.narration).includes(g));
    if (hit) {
      issues.push(makeIssue({ scene, category: "originality", severity: "minor",
        title: `Cụm mẫu chung chung kiểu AI hàng loạt ("${hit}")`,
        explanation: "Cụm mở đầu/chuyển ý có sẵn làm video nghe như nội dung sản xuất hàng loạt.",
        correction: "Thay bằng nghịch lý/câu hỏi cụ thể của đúng chủ đề này." }));
    }
    if (mode && scene.narration && !scene.syncCue) {
      issues.push(makeIssue({ scene, category: "alignment", severity: "minor",
        title: "Cảnh chưa khai báo syncCue khớp lời–hình",
        explanation: "Chưa ghi cụm lời đọc kích hoạt đổi hình/nhãn; khó kiểm chứng đồng bộ ±0,5 giây.",
        correction: "Ghi syncCue là nguyên văn cụm lời đọc mà hình/nhãn phải xuất hiện theo." }));
    } else if (scene.syncCue && !normText(scene.narration).includes(normText(scene.syncCue))) {
      issues.push(makeIssue({ scene, category: "alignment", severity: "major",
        title: "syncCue không xuất hiện trong lời đọc của cảnh",
        explanation: `syncCue "${scene.syncCue}" không khớp narration; hình sẽ đổi sai mốc lời.`,
        correction: "Sửa syncCue thành nguyên văn cụm trong lời đọc, căn theo audio thật." }));
    }
  });
  for (let i = 1; i < scenes.length; i++) {
    const a = normText(scenes[i - 1].visual), b = normText(scenes[i].visual);
    if (a && b && a === b) {
      issues.push(makeIssue({ scene: scenes[i], category: "visual", severity: "major",
        title: "Hai cảnh liên tiếp dùng nguyên một minh họa",
        explanation: "Hình lặp nguyên văn giữa hai cảnh là dấu hiệu nội dung mẫu/thiếu tiến triển hình ảnh.",
        correction: "Đổi góc/crop/zoom có chủ đích hoặc minh họa bước cơ chế tiếp theo, giữ continuity bible." }));
    }
  }
  // repeated stock filler across scenes (single use is fine)
  {
    const fillerCounts = new Map();
    for (const scene of scenes) {
      const low = normText(scene.narration);
      for (const phrase of FILLER_PHRASES) {
        let n = 0, at = low.indexOf(phrase);
        while (at !== -1) { n++; at = low.indexOf(phrase, at + phrase.length); }
        if (n) fillerCounts.set(phrase, (fillerCounts.get(phrase) || 0) + n);
      }
    }
    const repeated = [...fillerCounts.entries()].filter(([, n]) => n >= 3);
    const totalFiller = [...fillerCounts.values()].reduce((a, b) => a + b, 0);
    if (repeated.length || totalFiller >= 5) {
      issues.push(makeIssue({ category: "originality", severity: "minor",
        title: `Cụm chuyển ý mẫu lặp lại (${repeated.map(([p, n]) => `"${p}" ×${n}`).join(", ") || `${totalFiller} lượt filler`})`,
        explanation: "Filler chuyển ý lặp khắp video là dấu hiệu kịch bản mẫu; mỗi beat phải là bước nhân quả thật, không phải câu đệm.",
        correction: "Thay filler bằng câu cầu nối nhân quả cụ thể của đúng cơ chế này, hoặc cắt thẳng sang beat tiếp theo." }));
    }
  }
  // non-consecutive redundancy: same narration/visual returning later
  // (consecutive pairs are already checked above; final recap scene exempt
  // for narration so an honest conclusion summary is not punished)
  {
    let reported = 0;
    for (let i = 0; i < scenes.length && reported < 5; i++) {
      for (let j = i + 2; j < scenes.length && reported < 5; j++) {
        const a = scenes[i], b = scenes[j];
        if (j < scenes.length - 1 && wordCount(b.narration) > 12 &&
            jaccard(contentTokens(a.narration), contentTokens(b.narration)) > 0.62) {
          issues.push(makeIssue({ scene: b, category: "continuity", severity: "minor",
            title: `Cảnh lặp lại nội dung cảnh ${a.index} (không liên tiếp)`,
            explanation: `Lời đọc trùng lặp từ khóa cao với cảnh ${a.index}; người xem nghe lại cùng một ý giữa video.`,
            correction: "Cắt phần lặp hoặc biến thành bước nhân quả mới; tóm tắt chỉ để ở cảnh kết." }));
          reported++;
          continue;
        }
        const va = contentTokens(a.visual), vb = contentTokens(b.visual);
        if (va.size >= 4 && vb.size >= 4 && jaccard(va, vb) > 0.85) {
          issues.push(makeIssue({ scene: b, category: "visual", severity: "minor",
            title: `Minh họa gần trùng cảnh ${a.index} (không liên tiếp)`,
            explanation: "Cùng một plate/mô tả hình quay lại ở cảnh xa là dấu hiệu tái dùng hình thay vì tiến triển cơ chế.",
            correction: "Minh họa riêng cho bước cơ chế của cảnh này; giữ continuity bible nhưng đổi góc/crop có chủ đích nếu cố ý quay lại." }));
          reported++;
        }
      }
    }
  }
  // analytics tracking block (analytics-retention.md): identity fields are
  // declared in the storyboard, snapshots appended after publishing.
  if (mode && scenes.length) {
    if (!board.analytics) {
      issues.push(makeIssue({ category: "retention", severity: phase === "post" ? "minor" : "info",
        title: "Chưa khai báo analytics tracking cho video",
        explanation: "Không có khối analytics {hookType, payoffAtSec, series, experimentId} thì sau đăng không nối được viewed/swiped, APV, AVD, retention curve với quyết định hook/pacing/payoff.",
        correction: "Khai báo analytics trong storyboard và ghi snapshot 24/48/72 giờ (+7 ngày) sau đăng; so sánh cùng mode/cùng dải thời lượng/cùng tuổi snapshot, ghi rõ n." }));
    } else {
      const snaps = Array.isArray(board.analytics.snapshots) ? board.analytics.snapshots : [];
      const ages = snaps.map((s) => s?.ageHours).filter((a) => a != null);
      const dupAges = ages.filter((a, i) => ages.indexOf(a) !== i);
      if (dupAges.length) {
        issues.push(makeIssue({ category: "retention", severity: "minor",
          title: `Snapshot analytics trùng tuổi (${[...new Set(dupAges)].join(", ")} giờ)`,
          explanation: "Hai snapshot cùng ageHours làm sai lệch so sánh cùng tuổi giữa các video.",
          correction: "Giữ một snapshot cho mỗi mốc 24/48/72/168 giờ, ghi capturedAt thật cho snapshot trễ." }));
      }
      const oddAges = ages.filter((a) => ![24, 48, 72, 168].includes(a));
      if (oddAges.length) {
        issues.push(makeIssue({ category: "retention", severity: "info",
          title: `Snapshot analytics ngoài mốc chuẩn (${oddAges.join(", ")} giờ)`,
          explanation: "Snapshot ngoài 24/48/72/168 giờ vẫn dùng được nếu ghi tuổi thật, nhưng không so trực tiếp với mốc chuẩn của video khác.",
          correction: "Ưu tiên chụp đúng mốc chuẩn; snapshot lệch tuổi phải ghi capturedAt và chỉ so với snapshot cùng tuổi." }));
      }
    }
  }
  if (phase === "post" && mode && !board.finalReview) {
    issues.push(makeIssue({ category: "educational", severity: "minor",
      title: "Chưa ghi final review trước export",
      explanation: "Chưa có finalReview {reviewer, date, checks} xác nhận hook/khoa học/liên tục/sync/phụ đề/bìa trên file thật.",
      correction: "Làm vòng review cuối trên file thật và ghi finalReview trước khi export/đăng." }));
  }

  /* --- scores + gate --- */
  const scores = {};
  for (const d of DIMENSIONS) scores[d.id] = 100;
  for (const issue of issues) {
    scores[issue.dimension] = Math.max(0, scores[issue.dimension] - SEVERITY_DEDUCTION[issue.severity]);
  }
  const counts = { critical: 0, major: 0, minor: 0, info: 0 };
  for (const i of issues) counts[i.severity]++;
  const gate =
    counts.critical > 0 || counts.major > 0
      ? "blocked"
      : counts.minor > 0
        ? "conditional"
        : "approved";

  return {
    phase,
    mode,
    title: board.title || "",
    sceneCount: scenes.length,
    domains: domains.map((d) => ({
      id: d.id, labelVi: d.labelVi, labelEn: d.labelEn,
      hitCount: d.hitCount, matchedKeywords: d.matchedKeywords,
      sourceVenues: d.sourceVenues, safetyNotes: d.safetyNotes,
    })),
    references,
    issues: issues.sort(
      (a, b) =>
        SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) ||
        (a.sceneIndex || 999) - (b.sceneIndex || 999)
    ),
    counts,
    scores,
    gate,
    publicationRecommendation:
      gate === "blocked"
        ? "CHƯA ĐĂNG — còn lỗi nghiêm trọng/lớn chưa sửa."
        : gate === "conditional"
          ? "ĐĂNG ĐƯỢC SAU KHI SỬA các điểm nhỏ, hoặc ghi nhận rủi ro còn lại."
          : "ĐẠT cổng QA tự động — vẫn cần người kiểm chứng nguồn và xem khung hình cuối trước khi đăng.",
    inspectionScope: options.inspectionScope || (phase === "post" ? "script/storyboard/subtitles" : "script/storyboard"),
    videoInspected: Boolean(options.videoInspected),
  };
}
