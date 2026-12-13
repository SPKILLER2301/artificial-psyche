# Artificial Psyche · Mây

**v0.2.0 · Trò chuyện tiếng Việt trên máy cá nhân**

Mây là một bạn đồng hành AI cho một người dùng. Trước khi trả lời, Mây kết hợp tin nhắn mới với cảm xúc mô phỏng còn lại từ cuộc trò chuyện và 8 đặc điểm tính cách. Từ đó, Mây chọn cách đáp, chẳng hạn chỉ lắng nghe, đùa nhẹ, hỏi thêm hoặc nêu ý kiến riêng. Bạn có thể thử cùng một câu ở nhiều trạng thái để xem điều gì thay đổi.

**Đang dùng v0.1?** Dừng ứng dụng và [sao lưu trước khi nâng cấp](docs/guide.md). Bản mới tự chuyển dữ liệu sang định dạng mà v0.1 không đọc được.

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

## Cảm xúc có ảnh hưởng đến lời đáp không?

Mở **Thử cảm xúc**, giữ nguyên câu “Tôi về rồi.”, chọn **Vui** rồi bấm **So sánh**. Sau đó thử **Buồn** hoặc **Tò mò**. Bên phải là hai câu trả lời của cùng model với cùng lịch sử và ký ức. Chỉ câu thứ hai nhận thêm hướng dẫn về cảm xúc và tính cách. Thử nghiệm chạy trên máy, không gọi Jev và không lưu vào lịch sử.

Xem **Dự định của Mây** để biết hệ thống đã chọn cách nào. Ví dụ, khi tò mò Mây có thể muốn hỏi thêm. Nếu bạn nói “Đừng hỏi thêm nhé”, hệ thống sẽ bỏ ý định đó. Model có thể không làm đúng hướng dẫn, nhất là khi ngữ cảnh dài hoặc model nhỏ.

![Cùng tin nhắn “Tôi về rồi.” với hai lời đáp thật của qwen3:1.7b khi thử mức vui 95%](docs/compare.png)

## Thử ký ức

1. Nhấn **+** ở phần **Ký ức**, lưu “Mèo của mình tên Bắp”.
2. Gửi “Hôm nay mình làm được rồi!” rồi xem các thanh cảm xúc thay đổi. Chúng biểu diễn cường độ mô phỏng, không cộng thành 100%.
3. Tải lại trang và hỏi “Mèo nhà mình tên gì?”. Mây nhận lại ghi chú về Bắp kể cả khi bạn đã đổi model. Model nhỏ vẫn có thể trả lời sai.

## Chức năng hiện tại

- Câu trả lời hiển thị từng phần. Lịch sử, trạng thái, dự định và ghi chú được lưu vào SQLite trên máy.
- Chọn một trong ba cách đánh giá cảm xúc. Ollama trả JSON có cấu trúc, `rules` dùng từ khóa, Jev dùng Choice, Score và Noul. Cả ba đều dùng Ollama để viết câu trả lời.
- 17 trạng thái có thể đan xen và trở về mức nền theo thời gian. [Tùy chỉnh tính cách](docs/guide.md) trong tệp riêng hoặc thử bằng thanh kéo.
- Gợi lại tối đa một đoạn tin cũ do bạn viết nếu có ít nhất hai từ khóa chung. Khi số từ trùng bằng nhau, ưu tiên lượt có phản ứng mạnh hơn.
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
