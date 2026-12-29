/**
 * explainer-video · core/qa/report.mjs
 * Vietnamese Scientific & Educational QA report generator.
 */

import { DIMENSIONS } from "./review.mjs";

const SEVERITY_VI = {
  critical: "NGHIÊM TRỌNG",
  major: "LỚN",
  minor: "NHỎ",
  info: "THÔNG TIN",
};
const CATEGORY_VI = {
  scientific: "Khoa học",
  safety: "An toàn",
  logic: "Logic",
  continuity: "Liên tục cảnh",
  visual: "Hình ảnh",
  alignment: "Khớp lời–hình–phụ đề",
  educational: "Giáo dục",
  retention: "Giữ chân/hook",
  originality: "Tính gốc/chống mẫu hàng loạt",
};
const GATE_VI = {
  blocked: "⛔ CHẶN DUYỆT (blocked)",
  conditional: "⚠️ DUYỆT CÓ ĐIỀU KIỆN (conditional)",
  approved: "✅ ĐẠT CỔNG QA TỰ ĐỘNG (approved)",
};

function issueBlock(issue, i) {
  const lines = [
    `#### ${i + 1}. [${SEVERITY_VI[issue.severity]} · ${CATEGORY_VI[issue.category] || issue.category}] ${issue.title}`,
    `- **Vị trí:** ${issue.location}${issue.timestamp ? ` · mốc ${issue.timestamp}` : ""}`,
    `- **Vấn đề:** ${issue.explanation}`,
    `- **Sửa khoa học/nội dung:** ${issue.correction}`,
  ];
  if (issue.replacement) lines.push(`- **Nội dung thay thế gợi ý:** "${issue.replacement}"`);
  lines.push(`- **Prompt sửa sẵn cho Muse:** \`${issue.revisionPrompt}\``);
  return lines.join("\n");
}

export function renderVietnameseReport(result, meta = {}) {
  const { counts, scores, issues } = result;
  const byCat = (cats) => issues.filter((i) => cats.includes(i.category));
  const out = [];

  out.push(`# Báo cáo QA khoa học & giáo dục${result.title ? ` — ${result.title}` : ""}`);
  out.push("");
  out.push(`- **Giai đoạn:** ${result.phase === "post" ? "Sau render (post-generation)" : "Trước render (pre-generation)"}`);
  out.push(`- **Số cảnh review:** ${result.sceneCount}`);
  if (result.mode) out.push(`- **Chế độ sản xuất:** ${{ shorts: "Shorts (35–55 giây)", reel: "Reel (56–180 giây, mặc định 120–180)", "long-form": "Long-form (5–8 phút)" }[result.mode] || result.mode}`);
  out.push(`- **Phạm vi kiểm tra thực tế:** ${result.inspectionScope}`);
  out.push(
    result.videoInspected
      ? "- **Video:** ĐÃ trích và kiểm tra khung hình từ file video thật."
      : "- **Video:** CHƯA kiểm tra file video thật — báo cáo này chỉ dựa trên kịch bản/storyboard/phụ đề được cung cấp. Không được hiểu là đã xem video."
  );
  if (meta.videoPath) out.push(`- **File video:** \`${meta.videoPath}\``);
  if (meta.keyframes?.length) out.push(`- **Khung hình đã trích:** ${meta.keyframes.length} khung (${meta.keyframes.slice(0, 6).join(", ")}${meta.keyframes.length > 6 ? ", …" : ""})`);
  out.push("");

  out.push("## 1. Đánh giá tổng thể");
  out.push("");
  out.push(`**Cổng chất lượng:** ${GATE_VI[result.gate]}`);
  out.push("");
  out.push(
    `Phát hiện ${issues.length} vấn đề: ${counts.critical} nghiêm trọng, ${counts.major} lớn, ` +
      `${counts.minor} nhỏ. ` +
      (result.gate === "blocked"
        ? "Cổng QA chặn duyệt tự động cho tới khi sửa hết lỗi nghiêm trọng/lớn và chạy lại QA."
        : result.gate === "conditional"
          ? "Không còn lỗi chặn, nhưng nên sửa các điểm nhỏ trước khi đăng."
          : "Không phát hiện lỗi cấu trúc nào bằng kiểm tra tự động.")
  );
  out.push("");
  out.push(
    "> Điểm số dưới đây chỉ là heuristic hỗ trợ review, KHÔNG phải bằng chứng nội dung đúng khoa học. " +
      "Khẳng định khoa học chỉ được coi là đã kiểm chứng khi đối chiếu nguồn thẩm quyền thật và ghi lại tham chiếu."
  );
  out.push("");

  out.push("## 2. Điểm theo hạng mục (heuristic)");
  out.push("");
  out.push("| Hạng mục | Điểm /100 |");
  out.push("|---|---:|");
  for (const d of DIMENSIONS) out.push(`| ${d.labelVi} | ${scores[d.id]} |`);
  out.push("");

  out.push("## 3. Lĩnh vực khoa học & nguồn kiểm chứng");
  out.push("");
  if (result.domains.length) {
    for (const d of result.domains) {
      out.push(`### ${d.labelVi} (${d.labelEn}) — ${d.hitCount} lần nhắc`);
      out.push(`- Từ khóa khớp: ${d.matchedKeywords.slice(0, 10).join(", ")}`);
      out.push("- Nguồn thẩm quyền nên đối chiếu (đây là nơi tra cứu, KHÔNG phải trích dẫn):");
      for (const v of d.sourceVenues) out.push(`  - ${v}`);
      for (const n of d.safetyNotes) out.push(`- Lưu ý an toàn/chuẩn: ${n}`);
      out.push("");
    }
  } else {
    out.push("Không nhận diện được lĩnh vực khoa học nào từ kịch bản — kiểm tra lại đầu vào.");
    out.push("");
  }

  const sections = [
    ["## 4. Phát hiện kiểm chứng khoa học & an toàn", byCat(["scientific", "safety"])],
    ["## 5. Phát hiện logic, mạch kể & liên tục cảnh", byCat(["logic", "continuity"])],
    ["## 6. Phát hiện độ chính xác hình ảnh & khớp lời đọc", byCat(["visual", "alignment"])],
    ["## 7. Phát hiện chất lượng giáo dục, hook/giữ chân & tính gốc", byCat(["educational", "retention", "originality"])],
  ];
  for (const [heading, list] of sections) {
    out.push(heading);
    out.push("");
    if (!list.length) out.push("Không phát hiện vấn đề ở hạng mục này bằng kiểm tra tự động.");
    else list.forEach((issue, i) => out.push(issueBlock(issue, i), ""));
    out.push("");
  }

  out.push("## 8. Sửa bắt buộc trước khi đăng");
  out.push("");
  const required = issues.filter((i) => i.severity === "critical" || i.severity === "major");
  if (!required.length) out.push("Không có sửa bắt buộc từ cổng QA tự động.");
  else required.forEach((issue, i) => out.push(`${i + 1}. [${SEVERITY_VI[issue.severity]}] ${issue.location}: ${issue.title} — ${issue.correction}`));
  out.push("");

  out.push("## 9. Tham chiếu đã ghi trong storyboard");
  out.push("");
  if (!result.references.length) {
    out.push("Chưa ghi tham chiếu nào. Mọi số liệu/khẳng định mạnh phải được kiểm chứng và ghi nguồn thật trước khi đăng; tuyệt đối không bịa trích dẫn.");
  } else {
    for (const ref of result.references) {
      out.push(
        typeof ref === "string"
          ? `- ${ref}`
          : `- ${[ref.author || ref.publisher, ref.title, ref.year, ref.url].filter(Boolean).join(" · ")}`
      );
    }
  }
  out.push("");

  out.push("## 10. Khuyến nghị đăng bài");
  out.push("");
  out.push(`**${result.publicationRecommendation}**`);
  out.push("");
  out.push(
    "Trước khi đăng vẫn bắt buộc: (1) đối chiếu từng khẳng định/số liệu với nguồn thẩm quyền và ghi tham chiếu thật; " +
      "(2) xem khung hình trích từ file cuối ở kích thước thật, kiểm nhãn chạm đúng cấu trúc và phụ đề nguyên văn; " +
      "(3) chạy readcheck hai tỉ lệ khung hình; (4) ffprobe kiểm chứng file giao; " +
      "(5) final review trước export (hook đã trả lời, continuity, sync cue, bìa vùng an toàn). " +
      "Đạt QA không bảo đảm đủ điều kiện kiếm tiền YouTube — quyết định thuộc về YouTube theo từng trường hợp."
  );
  out.push("");
  return out.join("\n");
}
