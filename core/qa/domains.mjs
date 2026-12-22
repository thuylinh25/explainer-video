/**
 * explainer-video · core/qa/domains.mjs
 * Scientific domain detection + authoritative-source venues for the
 * Scientific & Educational QA system.
 *
 * IMPORTANT: `sourceVenues` are places to CONSULT when verifying a claim.
 * They are NOT citations. Never present a venue as a reference for a
 * specific claim, and never invent authors, titles, years, DOIs or URLs.
 * A claim is only "verified" when a real, retrieved source is recorded
 * in the storyboard/report `references` with enough detail to find it.
 */

export const DOMAINS = [
  {
    id: "medicine",
    labelVi: "Y học",
    labelEn: "Medicine",
    keywords: [
      "ung thư", "hóa trị", "xạ trị", "bệnh nhân", "điều trị", "thuốc", "liều",
      "triệu chứng", "chẩn đoán", "suy thận", "chạy thận", "viêm gan", "nhiễm trùng",
      "kháng sinh", "vắc xin", "vaccine", "cancer", "chemotherapy", "radiotherapy",
      "patient", "treatment", "diagnosis", "symptom", "clinical", "therapy", "dose",
    ],
    sourceVenues: [
      "WHO (who.int) — hướng dẫn và fact sheet",
      "NCI / NIH (cancer.gov, nih.gov) — thông tin ung thư và y sinh",
      "ESMO / ASCO — hướng dẫn thực hành lâm sàng ung thư",
      "MSD Manual / StatPearls — tổng quan lâm sàng (kiểm chứng chéo với hướng dẫn gốc)",
      "PubMed — bài báo gốc, ưu tiên systematic review và guideline",
    ],
    safetyNotes: [
      "Không đưa liều thuốc, phác đồ cá nhân hóa hay chỉ định điều trị cụ thể.",
      "Bắt buộc dấu hiệu cảnh báo/cấp cứu khi nội dung có thể khiến người xem trì hoãn đi khám.",
      "Dòng 'không thay thế tư vấn y tế' trong video hoặc caption.",
    ],
  },
  {
    id: "anatomy",
    labelVi: "Giải phẫu người",
    labelEn: "Human anatomy",
    keywords: [
      "giải phẫu", "cơ quan", "thận", "gan", "phổi", "tim", "não", "xương", "cơ bắp",
      "mạch máu", "dây thần kinh", "anatomy", "organ", "kidney", "liver", "lung",
      "heart", "brain", "bone", "muscle", "blood vessel", "nerve",
    ],
    sourceVenues: [
      "Atlas giải phẫu kiểm chứng được (vd BodyParts3D / Z-Anatomy, ghi giấy phép)",
      "OpenStax Anatomy and Physiology — sách mở, có rà soát",
      "StatPearls / MSD Manual — mô tả cấu trúc và vị trí",
    ],
    safetyNotes: [
      "Không tái tạo cấu trúc giải phẫu thiếu từ ảnh chụp màn hình hay suy từ atlas khác.",
      "Vị trí, hướng, quan hệ kề cận của cấu trúc phải khớp dataset/mô hình nguồn.",
    ],
  },
  {
    id: "biology",
    labelVi: "Sinh học",
    labelEn: "Biology",
    keywords: [
      "tế bào", "ty thể", "ribosome", "protein", "enzyme", "màng tế bào", "nhân tế bào",
      "sinh học", "cell", "mitochondria", "mitochondrion", "membrane", "organelle",
      "photosynthesis", "quang hợp", "hô hấp tế bào",
    ],
    sourceVenues: [
      "OpenStax Biology 2e / Concepts of Biology — sách mở",
      "NCBI Bookshelf (Molecular Biology of the Cell, Alberts) — bản mở",
      "Nature Scitable / Khan Academy Biology — kiểm chứng chéo khái niệm nền",
    ],
    safetyNotes: [
      "Phân biệt mô hình sơ đồ với cấu trúc thật: ghi rõ khi không theo tỉ lệ.",
    ],
  },
  {
    id: "genetics",
    labelVi: "Di truyền học",
    labelEn: "Genetics",
    keywords: [
      "dna", "rna", "mrna", "gen", "gene", "nhiễm sắc thể", "chromosome", "đột biến",
      "mutation", "nucleotide", "phiên mã", "transcription", "sao chép dna",
      "replication", "di truyền", "genetic", "xét nghiệm gen",
    ],
    sourceVenues: [
      "NIH NHGRI (genome.gov) — định nghĩa và giải thích di truyền",
      "OpenStax Biology 2e — chương di truyền phân tử",
      "NCBI Bookshelf — cơ chế sao chép/phiên mã/dịch mã",
    ],
    safetyNotes: [
      "Xét nghiệm gen: biến thể chưa rõ ý nghĩa không đủ kết luận bệnh; kết quả âm tính không loại trừ mọi nguyên nhân di truyền.",
      "Phát âm khóa Sciencepedia: DNA 'đi en ây', RNA 'a en ây', mRNA 'em a en ây', G 'gờ'; phụ đề giữ ký hiệu.",
    ],
  },
  {
    id: "physics",
    labelVi: "Vật lý",
    labelEn: "Physics",
    keywords: [
      "lực", "năng lượng", "vận tốc", "gia tốc", "điện trường", "từ trường", "sóng",
      "quang học", "nhiệt động", "force", "energy", "velocity", "acceleration",
      "electric field", "magnetic", "wave", "quantum", "lượng tử", "hấp dẫn", "gravity",
    ],
    sourceVenues: [
      "OpenStax University Physics / College Physics — sách mở",
      "NIST (nist.gov) — hằng số và đơn vị SI",
      "HyperPhysics (Georgia State) — kiểm chứng chéo công thức nền",
    ],
    safetyNotes: [
      "Mọi chuyển động trình bày như thật phải tuân bảo toàn năng lượng/động lượng và hướng lực.",
      "Ghi rõ khi mô phỏng tăng tốc thời gian hoặc phóng đại tỉ lệ.",
    ],
  },
  {
    id: "chemistry",
    labelVi: "Hóa học",
    labelEn: "Chemistry",
    keywords: [
      "phản ứng", "phân tử", "nguyên tử", "liên kết", "axit", "bazơ", "oxy hóa",
      "reaction", "molecule", "atom", "bond", "acid", "base", "oxidation",
      "electron", "proton", "neutron", "hóa trị của nguyên tố",
    ],
    sourceVenues: [
      "OpenStax Chemistry 2e — sách mở",
      "PubChem (NIH) — tính chất và cấu trúc chất",
      "IUPAC — danh pháp và định nghĩa chuẩn",
    ],
    safetyNotes: [
      "Phương trình phải cân bằng nguyên tử và điện tích; ghi rõ khi rút gọn.",
      "Không hướng dẫn chế tạo chất nguy hiểm.",
    ],
  },
  {
    id: "astronomy",
    labelVi: "Thiên văn học",
    labelEn: "Astronomy",
    keywords: [
      "ngôi sao", "hành tinh", "ngân hà", "vũ trụ", "hố đen", "mặt trời", "mặt trăng",
      "star", "planet", "galaxy", "universe", "black hole", "solar system",
      "hệ mặt trời", "quỹ đạo", "orbit", "telescope", "kính thiên văn",
    ],
    sourceVenues: [
      "NASA (nasa.gov) — dữ liệu và hình ảnh nhiệm vụ",
      "ESA (esa.int) — dữ liệu quan sát châu Âu",
      "OpenStax Astronomy — sách mở",
    ],
    safetyNotes: [
      "Khoảng cách/thời gian ánh sáng phải nhất quán; ghi rõ khi nén tỉ lệ không gian-thời gian.",
    ],
  },
  {
    id: "earth-science",
    labelVi: "Khoa học Trái Đất",
    labelEn: "Earth science",
    keywords: [
      "khí hậu", "động đất", "núi lửa", "đại dương", "khí quyển", "địa chất",
      "climate", "earthquake", "volcano", "ocean", "atmosphere", "geology",
      "mảng kiến tạo", "tectonic", "sóng thần", "tsunami",
    ],
    sourceVenues: [
      "IPCC (ipcc.ch) — báo cáo đánh giá khí hậu",
      "USGS (usgs.gov) — động đất, núi lửa, địa chất",
      "NOAA (noaa.gov) — đại dương và khí quyển",
      "NASA Earth Observatory — dữ liệu quan sát Trái Đất",
    ],
    safetyNotes: [
      "Phân biệt thời tiết ngắn hạn với xu hướng khí hậu; nêu khoảng không chắc chắn của dự báo.",
    ],
  },
];

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFC");

/**
 * Detect scientific domains from free text (script + storyboard).
 * Returns matched domains with hit counts, strongest first.
 */
export function detectDomains(text) {
  const hay = ` ${norm(text)} `;
  const hits = [];
  for (const d of DOMAINS) {
    let count = 0;
    const matched = [];
    for (const kw of d.keywords) {
      const needle = norm(kw);
      let idx = hay.indexOf(needle);
      let c = 0;
      while (idx !== -1) {
        c++;
        idx = hay.indexOf(needle, idx + needle.length);
      }
      if (c > 0) {
        count += c;
        matched.push(kw);
      }
    }
    if (count > 0) hits.push({ ...d, hitCount: count, matchedKeywords: matched });
  }
  const sorted = hits.sort((a, b) => b.hitCount - a.hitCount);
  // Avoid one stray keyword (e.g. "năng lượng" inside a biology script)
  // dragging in a whole extra domain: keep the strongest domain plus any
  // domain with at least two independent keyword hits.
  return sorted.filter((d, i) => i === 0 || d.matchedKeywords.length >= 2);
}

export function domainById(id) {
  return DOMAINS.find((d) => d.id === id) || null;
}
