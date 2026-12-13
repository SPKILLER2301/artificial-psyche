# Kiến trúc phiên bản 0.1

Mây phục vụ một người dùng cục bộ, một tiến trình Node và một luồng trò chuyện. Phần giao diện dùng HTML, CSS và JavaScript thuần để chạy ngay sau khi tải mã nguồn. TypeScript chạy trực tiếp trên Node 24. SQLite có sẵn trong Node. Không cần Python, CUDA Toolkit hoặc dịch vụ vector để cài ứng dụng.

```mermaid
flowchart TD
  UI[Trình duyệt trên máy] --> API[Node HTTP]
  API --> Check[Kiểm tra model local]
  Check --> D{Đánh giá tin mới}
  D --> Local[Ollama JSON]
  D --> Rules[Quy tắc]
  D --> Jev[Jev tùy chọn]
  Local --> A[Appraisal]
  Jev --> A
  Rules --> A
  A --> E[Cập nhật cảm xúc tạm thời]
  SQL[(SQLite)] --> E
  E --> Chat[Ollama hội thoại]
  SQL --> Chat
  Chat --> Commit[Lưu khi trả lời thành công]
  Commit --> SQL
  Commit --> UI
```

## Hai quyết định khác nhau

1. **Phản ứng.** `src/decision.ts` nhận tin nhắn mới, trả một `Appraisal`. Trường `emotion` chọn joy, concern, curiosity, surprise hoặc calm. Trường `intensity` từ 0 đến 4. Trường `uncertain` cho biết nên tránh suy đoán ý định. Chọn một phản ứng ở bước này vẫn cho phép nhiều cảm xúc cùng tồn tại trong trạng thái.
2. **Diễn đạt.** `src/chat.ts` ghép gợi ý giọng điệu từ `src/emotion.ts`, ghi chú, các cặp tin gần đây và tin nhắn hiện tại. Lượt tạo câu trả lời luôn chạy sau đánh giá để có thể sử dụng kết quả. Chia sẻ cùng model giúp máy 6 GB VRAM tránh thay đổi model liên tục.

Ollama dùng [Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs). Jev dùng [System One](https://docs.typesafe.ai/introduction/quickstart) với Choice cho phản ứng, Score làm tròn cho cường độ và Noul từ 0,5 cho dấu hiệu mơ hồ. Độ tin cậy của lựa chọn không phải cường độ cảm xúc. Luật từ khóa chỉ là phương án nhẹ, dễ sai khi mỉa mai hoặc dùng nhiều phủ định.

## Động học cảm xúc

Với mỗi chiều, gọi b là mức nền, x là cường độ đã lưu, t là số phút trôi qua và h là thời gian bán rã.

```text
sau_khi_nghỉ = b + (x − b) × 2^(−t/h)
tác_động = (intensity / 4) × (uncertain ? 0.4 : 0.8)
giá_trị_mới = sau_khi_nghỉ + (1 − sau_khi_nghỉ) × tác_động
```

Chỉ chiều vừa được chọn nhận tác động. Thời gian bán rã từ 5 đến 45 phút là thông số thiết kế ban đầu. Ví dụ với niềm vui ở mức nền 0,08 và điểm 3 rõ nghĩa, kết quả là 0,632. Sau 45 phút không có kích thích, giá trị còn 0,356. Các số này không phải phép đo tâm lý người dùng.

## Ranh giới dữ liệu

- `src/store.ts` lưu schema 1. Một dòng trong `turns` chứa cả cặp tin và ảnh chụp cảm xúc. Nếu model chat lỗi, ứng dụng không lưu nửa lượt. Ghi chú nằm trong `memories`. Bảng `usage` trừ lượt Jev trước khi gửi để lần thử lỗi không bị bỏ qua.
- Ollama nhận tin mới ở bước đánh giá cục bộ, rồi nhận ngữ cảnh hội thoại ở bước trả lời. `/api/show` kiểm tra model trước khi gửi nội dung. Chỉ chấp nhận máy chủ loopback tin cậy, từ chối model có cờ remote hoặc tên chứa cloud. Cấu hình Ollama của mỗi máy vẫn cần được kiểm tra riêng.
- Jev chỉ nhận tin nhắn mới và ba câu hỏi tĩnh. Không chuyển tiếp HTTP redirect, không tự thử lại. Quy tắc xử lý cục bộ thay thế khi lỗi, quá hạn hoặc kết quả sai cấu trúc. Không gọi Jev nếu chọn cách khác.
- `src/server.ts` kiểm tra Host, Origin và kiểu JSON. Chỉ phục vụ ba tài nguyên web cố định. Không có API thực thi lệnh hoặc đọc đường dẫn tùy ý. Cơ chế này không chống được ứng dụng độc hại đã chạy trên máy.
- Lịch sử đưa vào prompt được giới hạn theo số ký tự ước tính. Token thực tế phụ thuộc model, nên thông tin rất dài có thể bị cắt. Ký ức do người dùng nhập là dữ liệu chưa xác minh. Model có thể hiểu sai và không nên được cấp quyền hành động chỉ dựa vào câu trả lời.

## HTTP cho giao diện

| Phương thức | Đường dẫn | Dữ liệu |
|---|---|---|
| GET | /api/state | Trạng thái hiện tại |
| POST | /api/chat | `{ "text": "Xin chào", "provider": "ollama" }`, dùng provider từ state |
| POST | /api/remember | `{ "text": "Mình thích nhạc jazz" }` |
| POST | /api/forget | `{ "id": 1 }` |
| POST | /api/clear | `{}`, xóa toàn bộ lượt và cảm xúc, giữ ghi chú |

Mỗi phản hồi thành công trả về model, provider, messages, memories, emotions và notice. Chỉ xử lý một yêu cầu ghi tại một thời điểm. Khi bận trả 409. Lỗi dữ liệu trả 400, lỗi truy cập 403 và sự cố model trả 502. Giao diện hiển thị văn bản thuần, không diễn giải HTML do model tạo.
