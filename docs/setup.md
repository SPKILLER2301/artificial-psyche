# Cài đặt và cấu hình

[Trang chính](../README.md) · [Chọn model](models.md) · [Cách dùng](guide.md)

## Windows 11

1. Cài [Node.js LTS](https://nodejs.org/en/download), từ 24.12, và [Ollama cho Windows](https://ollama.com/download/windows). Nếu muốn clone, cài thêm [Git](https://git-scm.com/downloads/win). Có thể dùng PowerShell thay cho trình cài đặt đồ họa.

```powershell
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Ollama.Ollama -e
winget install --id Git.Git -e
```

2. Mở Ollama từ Start Menu, mở cửa sổ PowerShell mới. Kiểm tra phiên bản bằng `node -v`, `npm.cmd -v` và `ollama --version`.
3. Nếu đã có ZIP, giải nén vào thư mục riêng, mở thư mục chứa `package.json` trong Terminal. Nếu dùng Git và có quyền đọc repo, chạy hai dòng sau thay cho giải nén.

```powershell
git clone https://github.com/SPKILLER2301/artificial-psyche.git
cd artificial-psyche
```

4. Cấu hình lần đầu. Nếu đã có `.env`, giữ nguyên file hiện tại. Đường dẫn có dấu cách dùng được.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
ollama pull qwen3.5:4b
npm.cmd run doctor
npm.cmd start
```

5. Mở địa chỉ terminal in ra, mặc định là http://127.0.0.1:3210. Những lần sau chỉ cần mở Ollama rồi nhấp đúp `start.cmd` hoặc chạy `npm.cmd start`. Cửa sổ lệnh phải còn mở trong lúc chat.

**Muốn lưu model trên D?** Trước khi tải, tạo thư mục và đặt biến người dùng trong PowerShell.

```powershell
New-Item -ItemType Directory -Force D:\OllamaModels
[Environment]::SetEnvironmentVariable('OLLAMA_MODELS','D:\OllamaModels','User')
```

Thoát hẳn Ollama dưới khay hệ thống rồi mở lại. Cấu hình này áp dụng cho mọi dự án dùng Ollama và không tự chuyển model đã có. Nếu đã tải model trên C và đủ chỗ, bạn có thể giữ nguyên. Dữ liệu Mây vẫn nằm dưới thư mục dự án.

## macOS và Linux

Cài Node.js phiên bản tương ứng và [Ollama](https://ollama.com/download). Mở ứng dụng Ollama hoặc chạy `ollama serve` trong một terminal riêng nếu chưa có dịch vụ. Mở thư mục mã nguồn trong terminal thứ hai.

```sh
test -f .env || cp .env.example .env
ollama pull qwen3.5:4b
npm run doctor
npm start
```

## Biến cấu hình

Chỉnh `.env` bằng trình soạn thảo văn bản. Dừng bằng Ctrl+C, khởi động lại và tải lại tab để áp dụng. Biến môi trường do hệ điều hành đặt có ưu tiên cao hơn `.env`.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| CHAT_MODEL | qwen3.5:4b | Tên model đã tải trong `ollama list` |
| DECISION_PROVIDER | ollama | `ollama`, `rules` hoặc `jev` |
| DECISION_MODEL | trống | Dùng chung CHAT_MODEL khi chọn ollama |
| NUM_CTX | 4096 | Ngữ cảnh mỗi lượt suy luận từ 4096 đến 65536 token, tùy giới hạn model và bộ nhớ |
| OLLAMA_URL | http://127.0.0.1:11434 | Địa chỉ HTTP của Ollama trên loopback |
| PORT | 3210 | Cổng giao diện từ 1024 đến 65535 |
| JEV_API_KEY | trống | Khóa riêng chỉ cần khi bật Jev |
| JEV_DAILY_LIMIT | 20 | Số lần thử Jev tối đa trong ngày UTC trên cơ sở dữ liệu này, từ 0 đến 10000 |

## Jev

Đây là tùy chọn. Nếu muốn dùng [TypeSafe](https://docs.typesafe.ai/introduction/quickstart), xem [bảng giá](https://typesafe.ai/pricing) và tạo khóa tại [console](https://console.typesafe.ai/keys). Chỉ điền vào file `.env` trên máy bạn.

```dotenv
DECISION_PROVIDER=jev
JEV_API_KEY=thay_bang_khoa_cua_ban
JEV_DAILY_LIMIT=20
```

Mỗi tin nhắn có tối đa một lần thử Jev, chứa nguyên văn tin nhắn hiện tại cùng ba câu hỏi cố định. Không gửi nội dung riêng tư khi bật tùy chọn này. Phần hội thoại vẫn cần Ollama. Khi hết lượt, gặp lỗi hoặc nhận cấu trúc không hợp lệ, ứng dụng chuyển sang quy tắc cục bộ cho lượt đó và hiện thông báo.

Hạn mức đếm cả lần gọi lỗi, có hiệu lực sau khi khởi động lại và sau khi xóa trò chuyện. Đây là giới hạn số yêu cầu trong một bản dữ liệu, không giới hạn hóa đơn toàn tài khoản. Khôi phục bản sao cũ, chạy ở nhiều máy hoặc tạo dữ liệu mới có thể làm bộ đếm khác với số lượt thực tế. Đổi lại thành `ollama` hoặc `rules` để ngừng gửi tới TypeSafe. Nếu lộ khóa, thu hồi và tạo khóa mới.

## Xử lý lỗi

| Hiện tượng | Cách kiểm tra |
|---|---|
| PowerShell chặn npm.ps1 | Dùng `npm.cmd start`, không cần đổi chính sách PowerShell |
| Node báo không hiểu .ts hoặc node:sqlite | Kiểm tra `node -v` và nâng lên Node 24.12 trở lên |
| Không thấy file .env | Ứng dụng dùng mặc định. Đảm bảo tên file không có đuôi .txt nếu cần cấu hình |
| Không kết nối Ollama | Mở Ollama, chạy `ollama list`, đối chiếu OLLAMA_URL, chạy lại `npm run doctor` |
| Thiếu model | Chạy `ollama pull` kèm tên chính xác. Nếu chọn model phụ, tải cả hai |
| Cổng 3210 bận | Đóng phiên cũ trước. Hoặc đổi PORT nếu ứng dụng khác chiếm cổng |
| Đánh giá cảm xúc thường xuyên phải dùng quy tắc | Cập nhật Ollama, kiểm tra model hỗ trợ JSON schema và tùy chọn think, hoặc thử rules |
| Phản hồi lâu hoặc hết VRAM | Giữ NUM_CTX ở 4096, thử rules, giảm model. Xem [bài đo](models.md) |
| Không gọi được Jev | Kiểm tra khóa, hạn mức và kết nối. Doctor không gửi yêu cầu thử tới Jev |
