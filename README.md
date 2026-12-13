# Artificial Psyche · Mây

**v0.1.0 · Trò chuyện tiếng Việt trên máy cá nhân**

Mây là một bạn đồng hành AI cho một người dùng. Trước khi trả lời, ứng dụng đánh giá tin nhắn, kết hợp kết quả với trạng thái cảm xúc mô phỏng của các lượt trước và dùng tín hiệu này để chọn giọng điệu. Bạn có thể xem năm thanh cảm xúc, lưu điều muốn Mây nhớ và mang ký ức sang máy mới.

[Hướng dẫn cài đặt](docs/setup.md) · [Chọn model](docs/models.md) · [Sử dụng và sao lưu](docs/guide.md) · [Kiến trúc](docs/architecture.md) · [Lộ trình](ROADMAP.md)

![Màn hình trò chuyện và bảng cảm xúc của Mây, chụp với model nhỏ dùng kiểm thử](docs/chat.png)

## Bắt đầu nhanh

Cài [Node.js 24 LTS](https://nodejs.org/) từ bản 24.12 và [Ollama](https://ollama.com/download). Mở Ollama, vào thư mục có `package.json` rồi chạy trong terminal. Nếu dùng PowerShell và gặp lỗi `npm.ps1`, thay `npm` bằng `npm.cmd`.

```sh
ollama pull qwen3.5:4b
npm run doctor
npm start
```

Mở **[http://127.0.0.1:3210](http://127.0.0.1:3210)**. Giữ terminal đang chạy. Nhấn Ctrl+C để dừng. Không cần chạy bước biên dịch hay cài thư viện npm để trò chuyện. Trên Windows, bạn cũng có thể mở `start.cmd` sau khi tải model.

Với **RTX 3050 Laptop 6 GB và RAM 24 GB**, hãy thử cấu hình mặc định trước. Nếu mỗi lượt quá lâu, sao chép `.env.example` thành `.env`, đổi `DECISION_PROVIDER=rules` rồi chạy lại. Máy ít bộ nhớ hơn có thể thử `qwen3:1.7b`. Xem [bảng chọn theo RAM và VRAM](docs/models.md) trước khi tải nhiều model.

## Thử trong hai phút

1. Nhấn **+** ở phần **Ký ức**, lưu “Mèo của mình tên Bắp”.
2. Gửi “Hôm nay mình làm được rồi!” rồi xem các thanh cảm xúc thay đổi. Chúng biểu diễn cường độ mô phỏng, không cộng thành 100%.
3. Bấm **Xóa trò chuyện** trong phiên thử. Xác nhận sẽ xóa toàn bộ hội thoại và đặt lại cảm xúc. Ghi chú vẫn còn.
4. Tải lại trang và hỏi “Mèo nhà mình tên gì?”. Mây nhận lại ghi chú về Bắp kể cả khi bạn đã đổi model. Model nhỏ vẫn có thể trả lời sai.

## Những gì bản đầu làm được

- Một cuộc trò chuyện văn bản. Lịch sử, trạng thái và ghi chú được lưu vào SQLite trên máy.
- Chọn một trong ba cách đánh giá cảm xúc. Ollama trả JSON có cấu trúc, `rules` dùng từ khóa, Jev dùng Choice, Score và Noul. Cả ba đều dùng Ollama để viết câu trả lời.
- Trạng thái thay đổi theo sự kiện và thời gian. Mây dùng giọng điệu phù hợp với tin nhắn hiện tại, kể cả khi chủ đề thay đổi.
- Đổi model, sao lưu và khôi phục ký ức độc lập với trọng số model.

Ghi chú dài hạn do bạn chủ động lưu. Trò chuyện không tự huấn luyện model. Chức năng giọng nói, chơi game và xem phim thuộc [lộ trình](ROADMAP.md).

## Quyền riêng tư

Mặc định dùng Ollama trên máy, không yêu cầu API key. **Bật Jev sẽ gửi nội dung tin nhắn hiện tại đến TypeSafe và có thể tốn phí.** Lịch sử và ghi chú không được đính kèm vào yêu cầu Jev. Xem [cách giới hạn lượt gọi](docs/setup.md#jev).

Ứng dụng chỉ lắng nghe trên địa chỉ loopback, không có tài khoản hoặc mật khẩu. Bất kỳ ai dùng được tài khoản máy tính của bạn đều có thể đọc dữ liệu. SQLite và bản sao lưu chưa mã hóa. Không công khai cổng ứng dụng hay commit dữ liệu riêng.

## Phát triển

```sh
npm ci
npm run check
npm test
```

Các bài kiểm thử tự động chạy bằng Node.js, không cần GPU, API key hoặc Ollama. Chúng kiểm tra cả giao thức với dịch vụ mô phỏng và khả năng đọc lại bản sao SQLite. Xem [quy trình đóng góp](CONTRIBUTING.md).
