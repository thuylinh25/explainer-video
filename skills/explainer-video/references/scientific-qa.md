# Scientific & Educational QA — cổng chất lượng bắt buộc

Hệ QA tích hợp trong chính skill `explainer-video` (không phải skill riêng).
Áp dụng cho mọi video khoa học/giáo dục, song song với readcheck hình học
(`dual-aspect-qa.md`). **Ưu tiên ngang nhau (Linh chốt 2026-12-21): chính xác
khoa học = dễ hiểu = thu hút giữ chân (hook, nhịp, tò mò) — nhưng không bao
giờ bằng clickbait sai.** Hình đẹp không cứu nội dung sai; nội dung đúng mà
khó hiểu hoặc mở đầu nhạt cũng không đạt.

## 0. Video role model — DNA v6 (Linh chốt 2026-12-21)

Mẫu chuẩn tổng thể cho mọi video Sciencepedia sau này là **“DNA lưu và
truyền thông tin thế nào?” v6** (`out/dna-rule-new-v6-9x16-final.mp4`):
mở đầu thẳng vào minh họa + tiêu đề + nhãn + phụ đề, **không panel
highlight/“ĐIỂM NỔI BẬT” ở đầu** (Linh chốt 2026-12-21, thay quy tắc cũ;
câu hỏi cơ chế/nghịch lý thật nằm trong tiêu đề/lời đọc, trả lời trọn trong
bài), minh họa điện ảnh siêu thực tràn khung dọc, mỗi minh họa ≤20 giây,
hình là cấu trúc thật khớp từng ý lời đọc (không gắn nhãn chay lên hình gần
nhất), nhãn/chữ cố định không rung, đường chỉ trượt mượt không nhảy bậc,
camera dolly/lia vòng cung nhìn thấy rõ, phụ đề nguyên văn đồng bộ vùng an
toàn Reel, giọng gốc ~130 Hz và phát âm khóa ở mục 4. Chi tiết đầy đủ:
`references/sciencepedia-lessons.md`, mục “ROLE MODEL VIDEO MỚI — DNA v6”.

**Role model video dài (Linh chốt 2026-12-24):** mẫu chuẩn long-form là
**Tập 3 “CUỘC CHIẾN TRONG MÁU: KHI CƠ THỂ BỊ TẤN CÔNG” v2**
(`out/immune-war-ep3-16x9-v2-camera-ambient.mp4`, 1920×1080, 570,88 giây,
89 cảnh/89 minh họa, ≤9,9 giây/cảnh, YouTube `ppSpMl1JZuA`), supersede bản
tủy xương 22/12 (giữ làm lịch sử/tham khảo giọng-phụ đề). QA long-form phải chặn: hình
chương lặp cắt/lật cho nhiều cảnh thay vì minh họa riêng từng cảnh; thanh
đen/chữ HOOK/tên chương/bộ đếm cảnh phía trên; nhãn lệch cue lời đọc hoặc
điểm neo không chạm đúng cấu trúc được gọi tên trong chính hình của cảnh
(đặc biệt một điểm neo cố định dùng chung nhiều cảnh); camera rung lắc/
nhấp nháy. Bắt buộc trích và xem khung giữa **mọi cảnh** trên file cuối, ghi
label audit; DNA v6 vẫn là role model reel dọc. Chi tiết:
`references/sciencepedia-lessons.md`, mục “ROLE MODEL VIDEO DÀI”.

**Giới hạn thời lượng reel (Linh chốt 2026-12-22):** reel/Shorts dọc
Sciencepedia phải ngắn gọn, súc tích và **dưới 3 phút (<180 giây)**. Một reel
chỉ trả lời một câu hỏi/cơ chế cốt lõi; chủ đề quá rộng phải tách thành
nhiều reel hoặc chuyển phần đầy đủ sang bản ngang. Không tăng tốc giọng đọc
để ép dưới giới hạn. QA pre chặn storyboard/mockup dự kiến từ 180 giây trở
lên; QA post chặn file cuối từ 180 giây trở lên, trừ ngoại lệ Linh ra lệnh
rõ cho đúng video đó.

## 1. Hai cổng bắt buộc

### Cổng trước render (pre-generation)
Sau khi có kịch bản + mockup/storyboard phủ đủ thời lượng, **trước khi render**:

```bash
node "$EXPLAINER_ROOT/core/qa/science-qa.mjs" pre \
  --storyboard storyboard.json --out qa-pre.md --json qa-pre.json
# hoặc chỉ có kịch bản chữ:
node "$EXPLAINER_ROOT/core/qa/science-qa.mjs" pre --script narration.txt --out qa-pre.md
```

Storyboard JSON: `{ title, mode, hook, continuity, originality, chapters[],
learningObjectives[], references[], scenes[] }`, mỗi cảnh `{ title, start,
end, narration, visual, labels[], introduces[], uses[], transition, syncCue,
chapter, references[] }`. Chế độ sản xuất (`production-modes.md`): SHORTS
35–55 giây một câu hỏi, LONG-FORM 5–8 phút có chương; khai báo `mode` trong
storyboard hoặc `--mode shorts|long-form` — QA chặn thời lượng ngoài khung,
thiếu hook 1–3 giây, thiếu continuity bible/originality, cụm mẫu AI hàng
loạt, minh họa lặp nguyên văn, syncCue lệch lời đọc, long-form thiếu chương
và post thiếu final review. Storyboard cũ không khai báo mode giữ hành vi cũ
(không cổng thời lượng mode) để reel Sciencepedia <180 giây đã hẹn không bị
chặn ngược. Đạt QA không bảo đảm đủ điều kiện kiếm tiền YouTube. Mockup phải phủ toàn bộ thời lượng,
mỗi minh họa ≤20 giây, ghi khoảng thời gian từng cảnh; gửi từng khung lớn
riêng lẻ để duyệt, không gửi contact sheet nhỏ.

### Cổng sau render (post-generation)
Trên file cuối thật, trước khi giao/đăng:

```bash
node "$EXPLAINER_ROOT/core/qa/science-qa.mjs" post \
  --storyboard storyboard.json --video out/final.mp4 \
  --srt out/captions.srt --keyframes-dir out/qa-keyframes \
  --out qa-post.md --json qa-post.json
```

CLI tự ffprobe file video và trích khung hình tại giữa mỗi cảnh. **Chỉ được
nói "đã kiểm tra video" khi khung hình thật đã được trích và xem bằng mắt.**
Nếu chỉ có kịch bản/storyboard/phụ đề, báo cáo phải ghi rõ phạm vi đó —
không tuyên bố đã xem video.

Exit code: `0` đạt/duyệt có điều kiện, `2` cổng chặn (lỗi nghiêm trọng/lớn),
`1` lỗi đầu vào. `--no-fail` chỉ dùng khi đã ghi nhận rủi ro còn lại.

## 2. Sáu hạng mục review

| Hạng mục | Kiểm tra |
|---|---|
| Độ chính xác khoa học | Khẳng định/số liệu có nguồn thật; làm mềm tuyệt đối ("thường", "có thể", phạm vi); định nghĩa đúng phạm vi; an toàn y khoa |
| Nhất quán logic | Mâu thuẫn, nhân–quả thiếu cơ chế, kết luận không suy ra từ thân bài, thuật ngữ dùng trước khi giới thiệu |
| Liên tục nội dung | Cảnh nối tự nhiên, cầu nối chuyển cảnh, khái niệm giới thiệu trước khi dùng, không lặp ý, kết luận trả lời hook |
| Độ chính xác hình ảnh | Cấu trúc giải phẫu/phân tử đúng, chuyển động không gây hiểu sai, nhất quán hình giữa các cảnh, minh họa ≤20 giây |
| Khớp lời–hình–phụ đề | Cấu trúc lời đọc nhắc phải thấy + có nhãn chạm đúng; nhãn nổi bật phải được gọi tên; phụ đề nguyên văn đồng bộ mốc im lặng thật |
| Chất lượng giáo dục | Dễ hiểu plain, tải nhận thức, mục tiêu học tập, hook/nhịp/tò mò giữ chân không clickbait |

Điểm /100 từng hạng mục chỉ là heuristic hỗ trợ review, **không phải bằng
chứng đúng khoa học**.

## 3. Review khoa học theo lĩnh vực

Engine tự nhận diện lĩnh vực từ kịch bản: y học, giải phẫu người, sinh học,
di truyền học, vật lý, hóa học, thiên văn, khoa học Trái Đất — và liệt kê
nguồn thẩm quyền nên đối chiếu cho từng lĩnh vực (WHO/NCI/ESMO/ASCO, NIH
NHGRI, OpenStax, NASA/ESA, IPCC/USGS/NOAA, NIST, PubChem/IUPAC…).

Quy tắc nguồn, không ngoại lệ:
- **Không bịa trích dẫn**: không tự tạo tác giả, tiêu đề, năm, DOI, URL.
- Danh sách nguồn thẩm quyền là *nơi tra cứu*, không phải trích dẫn cho một
  khẳng định cụ thể.
- Khẳng định chỉ "đã kiểm chứng" khi đã đọc nguồn thật và ghi tham chiếu
  truy xuất được (tổ chức/tác giả + tiêu đề + năm/URL) trong storyboard.
- Số liệu không tìm được nguồn: bỏ hoặc làm mềm, không giữ số cho hay.
- Khẳng định chưa chắc: gắn cờ không chắc chắn, nói rõ giới hạn trong video
  hoặc bỏ; không trình bày giả thuyết như sự thật đã chốt.
- Nội dung cần xin phép bản quyền thì bỏ, chỉ dùng nguồn mở/giấy phép rõ.

## 4. Dễ hiểu ngang chính xác (plain language)

- Định nghĩa sớm, một ý nhân quả mỗi câu, câu ngắn; ai gửi/ai nhận rõ ràng.
- Thuật ngữ giải thích plain ngay lần đầu kèm nhãn trên hình; viết tắt mở
  rộng lần đầu; tối đa một thuật ngữ chính mỗi cảnh, phụ để nhãn nhỏ.
- Mọi cấu trúc nổi bật phải được gọi tên; nhãn gắn sát, đường chỉ chạm đúng
  cấu trúc — không gắn nhãn chay lên hình gần nhất (lỗi ty thể/DNA 2026-12-21).
- Ví dụ đời thường trước cơ chế sâu; đối chứng khỏe/bệnh, trước/sau khi hợp.
- Phát âm khóa Sciencepedia (thay mọi ghi chú cũ): DNA "đi en ây", RNA
  "a en ây", mRNA "em a en ây", CT "ci ti", G "gờ", gen "gien",
  protein "prô-tê-in". Chỉ văn bản TTS viết phiên âm; phụ đề/nhãn giữ ký hiệu. Chữ cái đơn độc đọc theo tên chữ cái tiếng Việt (Linh chốt 2026-12-21): M **“mờ”** (pha M “pha mờ”), S “ét”, G “gờ” — không đọc “em” cho M đơn. Viết tắt nhiều chữ cái đọc theo tên chữ cái tiếng Anh: URR **“iu a a”**, Kt **“kây ti”** (Kt/V “kây ti trên vi”), eGFR “i gi ép a”, G1–G5 “gi oăn–gi fai”, UF “iu ép”, Qb “kiu bi”, vitamin D “vi-ta-min đê” — rà mọi viết tắt trong kịch bản trước khi tạo giọng; phụ đề/nhãn giữ ký hiệu gốc. **Một viết tắt đọc một hệ duy nhất (Linh chốt 2026-12-31): tiếng Anh hết hoặc tiếng Việt hết, không nửa Anh nửa Việt** — mặc định tiếng Anh hết cho mọi chữ cái/chữ số (ADH “ây đi âych”, không “a đi hát”; MHC “em âych ci”, không “em hát ci”; bảng tên chữ A–Z + số tiếng Anh và QA đếm “viết tắt một hệ N/N, nửa Anh nửa Việt 0” ở sciencepedia-lessons.md “Bài học 31/12/2026 — viết tắt đọc một hệ duy nhất”).
- Giọng đọc gốc: nam trầm ấm chuẩn Bắc, median F0 ~130 Hz, tốc độ 1,0×,
  MP3 tạo sẵn, timeline theo audio thật; lệch rõ thì tạo lại.

## 5. Thu hút giữ chân, không clickbait sai

- **Hook 0–3,5 giây, không panel highlight**: câu hỏi cơ chế, nghịch lý
  hoặc tương phản thấy ngay trên hình qua tiêu đề + minh họa + nhãn + phụ
  đề; **không chèn panel “ĐIỂM NỔI BẬT”/highlight che minh họa ở đầu**
  (Linh chốt 2026-12-21). Khung đầu rõ mô hình + tiêu đề, tắt tiếng vẫn
  hiểu. Không mở đầu chào hỏi/"hôm nay chúng ta sẽ tìm hiểu".
- **Nhịp**: đổi điểm nhấn hình/camera mỗi 3,5–5 giây; minh họa ≤20 giây;
  toàn bộ reel dọc <180 giây, một câu hỏi/cơ chế cốt lõi, không nhánh phụ
  làm loãng mạch chính; camera dolly 13–15%/cảnh, lia vòng cung, xoay nhẹ —
  chuyển động nhìn thấy được nhưng vừa; đo frame-diff trên file cuối.
- **Tò mò có trả bài**: câu hỏi hook phải được trả lời trọn theo chuỗi nhân
  quả và nhắc lại ở kết luận. Hứa hẹn trong tiêu đề = nội dung thật giao.
- **Cấm clickbait sai**: "chữa khỏi 100%", "bí mật động trời", "bác sĩ không
  muốn bạn biết", hứa hẹn vượt bằng chứng, thumbnail/tựa gây hiểu sai cơ chế.
  Engine gắn cờ các mẫu này ở mức lỗi lớn, chặn duyệt.
- Phụ đề nguyên văn cụm ngắn đổi theo lời đọc, vùng an toàn Reel; caption
  song ngữ Việt trước Anh sau, hashtag cuối từng khối, link kiểm sống.

## 6. An toàn y khoa

- Cảnh/khối dấu hiệu cảnh báo riêng; đi khám sớm/cấp cứu khi nguy hiểm;
  không tự dùng/ngừng thuốc; không nêu liều/phác đồ cá nhân.
- Sốt trong hóa trị không tự quy cho hoại tử — nghĩ nhiễm trùng khi bạch cầu
  thấp; chèn ép tủy là cấp cứu. Xét nghiệm gen: biến thể chưa rõ ý nghĩa
  không đủ kết luận bệnh, âm tính không loại trừ mọi nguyên nhân di truyền.
- Dòng "không thay thế tư vấn y tế" và nguồn kiểm chứng trong video/caption.

## 7. Sửa tự động & báo cáo

Mỗi phát hiện gồm: vị trí cảnh + mốc thời gian, hạng mục, mức độ
(nghiêm trọng/lớn/nhỏ), giải thích, sửa khoa học, nội dung thay thế gợi ý và
**prompt sửa sẵn cho Muse**. Báo cáo tiếng Việt gồm: đánh giá tổng thể,
điểm từng hạng mục, phát hiện khoa học/logic/liên tục/hình/giáo dục, sửa bắt
buộc, tham chiếu đã ghi, khuyến nghị đăng bài.

Cổng chất lượng: còn lỗi nghiêm trọng hoặc lớn → **chặn duyệt tự động**,
sửa rồi chạy lại cả pre và post. Chỉ lỗi nhỏ → duyệt có điều kiện. Đạt cổng
tự động vẫn phải: đối chiếu nguồn thật, xem khung file cuối ở kích thước
thật, readcheck hai tỉ lệ, ffprobe — trước khi báo xong/đăng.
