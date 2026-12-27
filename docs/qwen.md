# Tạo 5.000 mẫu nháp cho Mây bằng Qwen

Đây là công cụ tùy chọn. Chat với Mây vẫn chạy như cũ. Kiểm tra điều khoản của **nhà cung cấp API lẫn model**, quyền dùng đầu ra để huấn luyện model khác và giới hạn miễn phí trước khi chạy. Nếu có thể, đặt trần chi phí bằng 0 tại nhà cung cấp. Công cụ chỉ đếm yêu cầu, không kiểm tra số dư. Không đưa khóa vào chat, Git hay tệp prompt.

## Cách 1 · Chỉ dùng prompt

Trong PowerShell tại thư mục dự án, sao chép prompt bằng lệnh sau.

```powershell
Get-Content .\docs\qwen-prompt.txt -Raw -Encoding UTF8 | Set-Clipboard
```

Dán vào Qwen, có thể thêm yêu cầu cụ thể ở cuối như “Viết 10 đoạn về việc nhận ra anh chỉ muốn được lắng nghe. Đổi bối cảnh mỗi đoạn.” Lưu riêng phần JSONL trả về dưới dạng UTF-8 trong thư mục `data`. Khi đã sao chép **kết quả** vào clipboard có thể dùng lệnh sau để tạo tệp mới.

```powershell
New-Item -ItemType Directory -Force data | Out-Null
$file = Join-Path (Resolve-Path data).Path ("may-" + [guid]::NewGuid() + ".jsonl")
[IO.File]::WriteAllText($file, (Get-Clipboard -Raw), [Text.UTF8Encoding]::new($false))
$file
```

Nếu Qwen chạy trong một trình soạn thảo có quyền ghi file, có thể giao việc bằng đoạn này.

> Đọc docs/qwen-prompt.txt như đặc tả tạo mẫu. Tạo 10 hội thoại mới theo đặc tả. Ghi JSONL UTF-8 vào một tệp mới data/may-thu-001.jsonl. Nếu tên đã tồn tại thì tăng số cho đến tên còn trống. Kiểm tra mỗi dòng phân tích được thành JSON và xen kẽ user, assistant. Chỉ báo đường dẫn và số mẫu. Không đọc .env, SQLite, lịch sử hay bất kỳ tệp riêng tư nào. Không sửa mã nguồn, tệp mẫu gốc hoặc dữ liệu cũ.

## Cách 2 · API tự ghi tệp

Cần API HTTPS tương thích OpenAI Chat Completions, hỗ trợ một tin user, temperature, max_tokens và trả choices[0].message.content. Dùng chính xác ID trên bảng điều khiển của nhà cung cấp. Không mặc định tên hiển thị là ID. Không dùng URL giao diện web. Công cụ chỉ gửi prompt và các gợi ý tổng hợp, không gửi dữ liệu người dùng. Khóa dùng trong phiên PowerShell. Không nhập khóa nếu chưa kiểm tra tên miền.

```powershell
Set-Location "$env:USERPROFILE\artificial-psyche"
$env:MAY_QWEN_URL = Read-Host "URL HTTPS day du den /chat/completions"
$env:MAY_QWEN_MODEL = Read-Host "Model ID"
$secret = Read-Host "API key" -AsSecureString
$env:MAY_QWEN_KEY = [Net.NetworkCredential]::new("", $secret).Password
$secret.Dispose()
node scripts/qwen-dataset.mjs run 1
```

Mở tệp trong thư mục được in ở cuối. Đọc kỹ đại từ, căn cứ, mức độ tự nhiên và cách Mây dừng trêu. Nếu đạt, thử 10 lần gọi, rồi mới chạy dài. Mỗi lần chạy đọc lại tiến độ trong `data/may-qwen/batches`. Không chạy hai tiến trình cùng lúc.

```powershell
node scripts/qwen-dataset.mjs run 10
# Chỉ dùng khi đã kiểm tra hạn mức và chất lượng
node scripts/qwen-dataset.mjs run 500
```

Số sau run là **giới hạn lần gọi**. Mặc định mỗi yêu cầu lấy tối đa 10 đoạn, 2–4 cặp tin mỗi đoạn. Công cụ dừng khi đủ 5.000 bản nháp hoặc hết lượt gọi. Nếu có dòng bị loại, cần chạy tiếp. Nếu trả lời bị cắt, đặt `$env:MAY_BATCH="5"`. API lỗi hoặc một lô không có mẫu hợp lệ thì dừng. Với HTTP 429, chờ theo quy định nhà cung cấp. Nhấn Ctrl+C để ngắt. Lô đã ghi xong vẫn còn. Thư mục batches chỉ dùng cho tiến độ tự động, không sửa tay.

```powershell
# Đóng gói lại sau khi ngắt, không gọi API
node scripts/qwen-dataset.mjs pack
Remove-Item Env:MAY_QWEN_KEY -ErrorAction SilentlyContinue
```

## Duyệt bằng Studio

Mỗi lần đóng gói tạo **một thư mục mới** `data/may-qwen/studio-*` chứa toàn bộ tiến độ tại thời điểm đó. Chọn thư mục mới nhất, chỉ nhập các tệp JSONL. Mỗi tệp tối đa 500 mẫu và 950.000 byte. Không cần thay thế docs/studio-demo.jsonl. Không gửi thư mục data lên Git.

| Tệp | Số đoạn mục tiêu |
|---|---:|
| daily · đời thường | 1.000 |
| tease · trêu nhẹ | 800 |
| listen · đồng cảm | 700 |
| topic · gợi chuyện | 600 |
| opinion · chính kiến | 500 |
| adult · tình cảm người lớn | 500 |
| humor · hài hước | 400 |
| memory · ký ức | 500 |

1. Chạy `npm.cmd start`, vào [Studio](http://127.0.0.1:3210/studio), chọn **Nhập JSONL**. Điền tên model, nguồn và quyền sử dụng thực tế. Dùng tập **Huấn luyện**. Bộ kiểm thử nên do người khác viết hoặc tự soạn độc lập. Không tính các mẫu kiểm thử vào 5.000 bản nháp.
2. Đọc trước các tệp adult và xác nhận tuổi, đồng thuận khi đúng. Với humor chọn mức hài đen 1 nếu đúng với nội dung. Xem `manifest.json` để đối chiếu. Dữ liệu được nhập dưới dạng nháp.
3. Công cụ loại trùng lời mở đầu và câu trả lời cuối sau chuẩn hóa, loại câu người dùng khớp Inspector và kiểm tra bộ lọc Studio. Vẫn cần đọc lại để phát hiện lặp ý, nhầm vai, bịa ký ức, lời thoại thiếu tự nhiên hoặc nội dung ngoài phạm vi. Sửa hoặc xóa trong Studio. Duyệt thủ công trước khi [xuất SFT hoặc DPO](studio.md). Việc chạy lại không ghi đè mẫu đã duyệt. Không nhập lại các tệp cũ nếu đã xóa mẫu trong Studio.
