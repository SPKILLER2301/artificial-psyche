# Kiến trúc Mây 0.2

Mây phục vụ một người và một cuộc trò chuyện trên máy cá nhân. Node 24 chạy TypeScript, phục vụ giao diện HTML/CSS/JavaScript và lưu dữ liệu bằng SQLite. Ollama tạo câu trả lời. Đổi model hội thoại vẫn giữ nguyên dữ liệu trên đĩa.

```mermaid
flowchart TD
  UI[Trình duyệt] --> API[Node HTTP]
  API --> Check[Kiểm tra model trên máy]
  Check --> D[Đánh giá tin mới bằng Ollama, quy tắc hoặc Jev]
  D --> E[Cập nhật 17 mức cảm xúc]
  SQL[(SQLite)] -->|Trạng thái trước| E
  P[Tính cách] --> E
  P --> Plan[Chọn cách đáp]
  E --> Plan
  Plan --> Chat[Ollama hội thoại]
  SQL -->|Ghi chú và lịch sử liên quan| Chat
  Chat -->|Từng đoạn văn bản| UI
  Chat -->|Lượt hoàn tất| SQL
```

## Một lượt trò chuyện

1. **Đánh giá sự kiện.** `src/decision.ts` chỉ xét tin mới. Khi người dùng nói “Mình buồn”, Mây có thể thấy lo cho họ. `Appraisal` gồm phản ứng nổi bật của Mây (`emotion`), cường độ nguyên từ 0 đến 4 (`intensity`) và dấu hiệu mơ hồ (`uncertain`). Đây là mô phỏng, không dùng để chẩn đoán người dùng.
2. **Cập nhật trạng thái.** `src/emotion.ts` tính mức cảm xúc còn lại sau khoảng nghỉ, rồi thêm tác động của sự kiện. Nhiều cảm xúc có thể cùng tồn tại.
3. **Chọn cách đáp.** `planResponse` kết hợp trạng thái, tính cách, tin mới và việc Mây vừa hỏi ở lượt trước. Kế hoạch gồm cảm xúc chính, sắc thái phụ nếu phù hợp, tâm trạng, cách đáp và quyết định hỏi thêm. Yêu cầu chỉ lắng nghe được ưu tiên. Tâm trạng được tính từ trạng thái hiện tại mỗi lượt.
4. **Viết và lưu.** `src/chat.ts` gửi cho model hướng dẫn định tính về cách biểu lộ, chẳng hạn “kín đáo, ít lời”. Các mức phần trăm trên giao diện không được đưa vào hướng dẫn. Sau khi Ollama trả lời xong, một lần ghi lưu cả hai tin, trạng thái và kế hoạch. Nếu luồng bị ngắt giữa chừng, phần chữ đã hiện có thể chưa được lưu. Khi Ollama kết thúc vì chạm giới hạn độ dài, Mây lưu phần đã trả lời và báo cho người dùng.

Nếu dự định là dừng, chat thông thường lọc một số lời mời hỏi thêm ở cuối câu trả lời như “Bạn có muốn kể thêm không?”. Bộ lọc chỉ xét phần sau một câu đã hoàn thành và bỏ qua một số yêu cầu viết, dịch hoặc trích dẫn. Đây là quy tắc theo cụm từ, có thể bỏ sót hoặc nhận nhầm. Chế độ **Thử cảm xúc** giữ nguyên văn kết quả để quan sát tác dụng của hướng dẫn.

### Ba nguồn đánh giá

| `DECISION_PROVIDER` | Cách đánh giá |
|---|---|
| `ollama` | Mặc định dùng [Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs). Nếu để trống `DECISION_MODEL`, hai bước chạy lần lượt trên cùng model. |
| `rules` | So khớp cụm từ tiếng Việt và tiếng Anh, có xử lý một số câu phủ định. Dễ sai với lời mỉa mai hoặc câu cần ngữ cảnh cũ. Bước viết câu trả lời vẫn cần Ollama. |
| `jev` | [TypeSafe System One](https://docs.typesafe.ai/introduction/quickstart) nhận tin hiện tại và ba câu hỏi cố định. Choice chọn phản ứng, Score làm tròn thành cường độ, Noul từ 0,5 đánh dấu mơ hồ. |

Nếu đánh giá lỗi, quá hạn, sai định dạng hoặc hết lượt Jev, ứng dụng chuyển sang quy tắc cục bộ cho lượt đó và hiện thông báo. Jev chỉ được gọi khi bật rõ ràng. Hạn mức mặc định là 20 lần mỗi ngày UTC. Ứng dụng ghi nhận lượt trước khi gửi, kể cả lần gọi thất bại, và không tự thử lại.

## Cảm xúc và tính cách

`personality.json` đặt tám đặc điểm trong khoảng 0–1. Khi khởi động, `src/personality.ts` ưu tiên `data/personality.json` nếu có và kiểm tra đủ tám khóa. Độ nhạy ảnh hưởng trực tiếp tới phản ứng. Bảy đặc điểm còn lại điều chỉnh cách diễn đạt, hỏi thêm, khám phá, hỗ trợ, đùa và phản biện. Trò chuyện không tự thay đổi các tham số này hay huấn luyện lại model.

Mỗi chiều cảm xúc có mức nền b và thời gian bán rã h từ 5 đến 90 phút. Với mức đã lưu x, sau t phút ứng dụng tính lại khi đọc trạng thái, không cần chạy tác vụ nền.

```text
mức sau khi nghỉ = b + (x − b) × 2^(−t/h)
tác động = (0,42 + 0,5 × độ nhạy) × (cường độ / 4) × hệ số rõ nghĩa
mức mới của chiều được chọn = mức sau khi nghỉ + (1 − mức sau khi nghỉ) × tác động
```

Hệ số rõ nghĩa là 0,5 khi mơ hồ và 1 khi rõ nghĩa. Với độ nhạy mặc định 0,76, niềm vui ở nền 0,08 nhận điểm 3 rõ nghĩa sẽ tăng lên 0,632. Sau 45 phút nghỉ, mức này còn 0,356. Các chiều khác được nhân với `1 − 0,24 × tác động`. Khi phản ứng mới là bình yên, hệ số 0,24 tăng lên 0,55.

## Trí nhớ và quyền riêng tư

- `src/store.ts` lưu `data/psyche.sqlite`. Phiên bản lược đồ 2 thêm cột kế hoạch vào `turns` khi mở dữ liệu cũ. Các chiều còn thiếu trong trạng thái năm chiều cũ nhận giá trị nền.
- Giao diện lấy tối đa 50 lượt gần nhất. Model nhận tối đa sáu cặp tin gần nhất theo ngân sách ký tự ước tính, cùng tối đa tám ghi chú do người dùng nhập. Token thực tế tùy model.
- Sau khi bỏ qua sáu lượt mới nhất, Mây tìm trong tối đa 200 lượt cũ có thể xét. Với mỗi lượt có kế hoạch, Mây xét 240 ký tự đầu của tin người dùng. Cần ít nhất hai từ có nghĩa trùng nhau. Điểm bằng số từ khác nhau trùng khớp cộng nửa cường độ cảm xúc chính lúc đó. Mây chỉ đưa vào ngữ cảnh tối đa một tin cũ và không dùng câu trả lời trước làm dữ kiện ở bước này.
- Xóa lịch sử đặt lại cảm xúc và kế hoạch, giữ ghi chú và bộ đếm Jev. Xóa một ghi chú không xóa những chỗ từng đề cập tới nội dung đó trong lịch sử. Bản sao SQLite trong `backups/` không mã hóa, cần giữ riêng tư. Tệp tính cách tùy chỉnh cần sao lưu riêng.
- Máy chủ chỉ lắng nghe trên `127.0.0.1`, kiểm tra Host, Origin và kiểu JSON. Mây kiểm tra model qua `/api/show`, từ chối cờ model từ xa và tên chứa `cloud`. Chỉ nên dùng máy chủ Ollama cục bộ đáng tin cậy. Ứng dụng không cách ly dữ liệu khỏi các chương trình khác chạy dưới cùng tài khoản.

## So sánh cách đáp

`/api/compare` nhận một trạng thái cảm xúc và bộ tính cách thử nghiệm. Hai lượt sinh chạy lần lượt với cùng model, ngữ cảnh gần đây và seed 2301. Lượt đầu dùng chỉ dẫn chung, lượt sau thêm hướng dẫn từ kế hoạch. Phép thử bỏ qua bước đánh giá sự kiện, không gọi Jev và không ghi lịch sử. Cùng seed vẫn có thể cho kết quả khác tùy môi trường chạy.

## HTTP cho giao diện

| Phương thức | Đường dẫn | Dữ liệu |
|---|---|---|
| GET | `/api/state` | Model, nguồn đánh giá, lịch sử, ghi chú, cảm xúc, tính cách, kế hoạch gần nhất và thông báo |
| POST | `/api/chat` | `text` từ 1–1.500 ký tự, `provider` lấy từ trạng thái, tùy chọn `stream` |
| POST | `/api/compare` | `text`, đủ 17 giá trị `emotions` và tám giá trị `personality` trong khoảng 0–1. Trả về `baseline`, `variant` và `plan` |
| POST | `/api/remember` | `text` từ 1–160 ký tự |
| POST | `/api/forget` | `id` của ghi chú |
| POST | `/api/clear` | `{}` để xóa các lượt trò chuyện |

Các yêu cầu POST dùng JSON và chạy lần lượt. Nếu máy chủ đang bận, yêu cầu tiếp theo nhận 409. Với `stream: true`, mỗi dòng NDJSON mang một đoạn `delta`, rồi kết thúc bằng `state` hoặc `error`. Giao diện cần đọc dòng cuối ngay cả khi HTTP đã trả 200.
