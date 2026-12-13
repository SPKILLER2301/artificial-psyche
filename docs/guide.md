# Trò chuyện và giữ ký ức khi đổi máy

[Trang chính](../README.md) · [Cài đặt](setup.md) · [Kiến trúc](architecture.md)

## Dùng hằng ngày

- Nhập tối đa 1.500 ký tự. Enter gửi tin, Shift+Enter xuống dòng. Các gợi ý ở trang chào chỉ điền vào ô soạn, bạn có thể sửa trước khi gửi.
- Mây trả lời sau khi hoàn tất lượt sinh văn bản. Lượt đầu có thể mất thời gian nạp model. Nếu lỗi, nội dung trở lại ô soạn để bạn thử lại. Đóng trang sau khi gửi không bảo đảm hủy yêu cầu trên máy chủ.
- Nhấn nút bảng bên cạnh tên model để đóng hoặc mở phần cảm xúc và ký ức. Khi thu nhỏ cửa sổ, bấm nút ở góc trên bên phải để xem bảng.
- Năm thanh thể hiện phản ứng mô phỏng của Mây. Ví dụ, tin bất ngờ có thể đẩy thanh **Bất ngờ** lên rồi giảm nhanh hơn **Niềm vui**. Giá trị được tính lại mỗi lần tải dữ liệu, không chạy suy luận khi bạn nghỉ.

## Phân biệt lịch sử và ký ức

| Dữ liệu | Khi nào được dùng | Cách xóa |
|---|---|---|
| Lịch sử | Hiện 50 cặp tin gần nhất. Model nhận tối đa 6 cặp vừa với ngân sách ngữ cảnh | Xóa trò chuyện sẽ xóa tất cả các lượt, kể cả các lượt không hiển thị |
| Cảm xúc | Cập nhật sau khi có phản hồi thành công | Xóa trò chuyện đưa các thanh về mức nền |
| Ký ức | Tối đa 8 ghi chú, mỗi ghi chú 160 ký tự. Tất cả được gửi vào mỗi lượt tạo câu trả lời cục bộ | Bấm dấu × ở từng ghi chú và xác nhận |
| Lượt Jev | Đếm theo ngày UTC trên từng cơ sở dữ liệu | Không thay đổi khi xóa lịch sử hoặc ghi chú |

Để giữ sở thích qua nhiều lần trò chuyện, nhấn **+** trong mục **Ký ức**, nhập “Mình thích câu trả lời ngắn, có ví dụ” và chọn **Lưu ký ức**. Muốn sửa thì xóa ghi chú cũ và thêm lại. Chỉ nói “hãy nhớ” trong cuộc trò chuyện sẽ không tự tạo ghi chú.

Xóa ghi chú không xóa các tin nhắn từng nhắc đến nó. Khi cần quên một thông tin, hãy kiểm tra cả lịch sử và các bản sao lưu. Không dùng ghi chú để lưu mật khẩu hay khóa API.

## Đổi model trên cùng máy

1. Chạy `npm run backup`, ghi lại tên file in ra.
2. Tải model mới, ví dụ `ollama pull qwen3:4b-instruct`.
3. Dừng ứng dụng, đặt `CHAT_MODEL=qwen3:4b-instruct` trong `.env`, để trống `DECISION_MODEL` nếu muốn dùng chung.
4. Chạy `npm run doctor`, `npm start`, tải lại trang. Kiểm tra tên model, ghi chú và một câu hỏi về thông tin đã lưu.

Model mới có thể diễn đạt khác. Để quay lại, đổi tên về model cũ và khởi động lại. Thao tác này không thay đổi database.

## Sao lưu và chuyển máy

```sh
npm run backup
```

Lệnh dùng API sao lưu của SQLite để tạo `backups/psyche-<thời điểm>.sqlite`, sau đó chạy `PRAGMA integrity_check`. File chứa toàn bộ lịch sử, cảm xúc, ký ức và số lượt Jev. Nó không gồm model, file cấu hình hoặc khóa API. **Bản sao chưa mã hóa.** Dùng ổ đĩa mã hóa khi di chuyển và giữ bản gốc đến khi kiểm tra xong.

Khôi phục trên máy mới với cùng phiên bản ứng dụng hoặc bản hỗ trợ schema 1.

1. Cài Node, Ollama và model, giải nén mã nguồn. Dừng mọi tiến trình Mây trước khi chép file.
2. Nếu có thư mục `data`, sao lưu dữ liệu hiện tại trước. Dùng một thư mục dự án mới để tránh ghi đè.
3. Tạo thư mục `data` ở cạnh `package.json`. Chép **một** bản sao vào đó với tên `psyche.sqlite`. Ví dụ PowerShell sau sẽ từ chối ghi đè thư mục có sẵn.

```powershell
$source = Read-Host 'Duong dan day du den file .sqlite da sao luu'
if (Test-Path .\data) { throw 'Hay dung thu muc du an moi de giu lai du lieu hien tai.' }
if (!(Test-Path -LiteralPath $source -PathType Leaf)) { throw 'Khong tim thay tep' }
New-Item -ItemType Directory -Path .\data -ErrorAction Stop
Copy-Item -LiteralPath $source -Destination .\data\psyche.sqlite -ErrorAction Stop
```

4. Tạo `.env` mới nếu cần. Chạy `npm run doctor` rồi `npm start`. Đối chiếu các ghi chú và lượt chat gần nhất trước khi dọn máy cũ.

Không chạy hai bản máy chủ chung một file SQLite. Không đồng bộ nóng thư mục `data` bằng phần mềm đồng bộ đám mây. Sao lưu ra file riêng trước khi di chuyển.
