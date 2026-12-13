# Chọn model cho hội thoại tiếng Việt

## Cấu hình đề xuất cho RTX 3050 Laptop 6 GB

Với Windows 11, Core i5-12450HX và 24 GB RAM, hãy thử **một model cho cả hai lượt xử lý**. Lượt đầu đánh giá sự kiện, lượt sau viết câu trả lời. Dùng chung model giúp tránh phải đổi model trong bộ nhớ ở mỗi tin nhắn.

Chạy trong PowerShell sau khi cài [Ollama](https://ollama.com/download/windows).

```powershell
ollama pull qwen3.5:4b
ollama list
```

Đặt các dòng sau trong `.env` ở thư mục gốc dự án rồi khởi động lại ứng dụng.

```dotenv
CHAT_MODEL=qwen3.5:4b
DECISION_PROVIDER=ollama
DECISION_MODEL=
NUM_CTX=4096
```

Nếu máy phản hồi chậm, thử `DECISION_PROVIDER=rules` trước. Nếu vẫn thiếu bộ nhớ, chạy `ollama pull qwen3:4b-instruct` rồi đổi `CHAT_MODEL=qwen3:4b-instruct`. Giữ nguyên các biến khác để so sánh từng thay đổi.

## Chọn theo phần cứng

Các mức dưới đây là điểm bắt đầu thử nghiệm. Dung lượng gói tải không cho biết chính xác VRAM cần dùng. Model còn cần bộ nhớ cho ngữ cảnh, tính toán và các ứng dụng chạy cùng lúc.

| Máy đang dùng | Model nên thử | Gói tải xấp xỉ | Lưu ý |
|---|---|---:|---|
| Chỉ có CPU, RAM 8–16 GB | [qwen3:1.7b](https://ollama.com/library/qwen3:1.7b) | 1,4 GB | Dùng `rules`, kiểm tra kỹ khả năng hiểu câu phủ định |
| GPU 4 GB hoặc CPU và RAM từ 16 GB | [qwen3:4b-instruct](https://ollama.com/library/qwen3:4b-instruct) | 2,5 GB | Thử nếu cần tiết kiệm bộ nhớ khi chat văn bản |
| GPU 6 GB hoặc Apple Silicon có 16 GB bộ nhớ hợp nhất | [qwen3.5:4b](https://ollama.com/library/qwen3.5:4b) | 3,3–4 GB | Thử với ngữ cảnh 4.096 token |
| GPU 8 GB | [qwen3:8b](https://ollama.com/library/qwen3:8b) | 5,2 GB | So sánh độ trễ và chất lượng với bản 4B |
| GPU từ 12 GB hoặc Apple Silicon có từ 24 GB bộ nhớ hợp nhất | [qwen3.5:9b](https://ollama.com/library/qwen3.5:9b) | 6,6–7,6 GB | Chỉ tăng ngữ cảnh sau khi đo bộ nhớ còn trống |

Hai mức dung lượng của Qwen3.5 tương ứng với các bản llama.cpp và MLX mà Ollama liệt kê. Các tag có thể được cập nhật. Xem dung lượng và ID bản thực tế bằng `ollama list`. Với Apple Silicon, hệ điều hành và GPU dùng chung bộ nhớ. Nếu định phân phối lại trọng số, hãy kiểm tra giấy phép trên trang model.

## Chọn cách đánh giá cảm xúc

| `DECISION_PROVIDER` | Khi nên dùng | Đánh đổi |
|---|---|---|
| `ollama` | Muốn đánh giá theo ngữ cảnh ngay trên máy | Thêm một lượt suy luận. JSON đúng cấu trúc vẫn có thể sai về ngữ nghĩa |
| `rules` | CPU yếu, cần phản hồi nhanh hoặc đang đo riêng phần hội thoại | Luật cố định có thể bỏ sót mỉa mai và tiếng Việt không dấu |
| `jev` | Muốn thử đánh giá có kiểu dữ liệu của TypeSafe | Cần Internet và khóa API. Dữ liệu trong yêu cầu đánh giá được gửi ra ngoài máy và có thể phát sinh [chi phí](https://typesafe.ai/pricing) |

Để thử model phụ, tải `qwen3:1.7b` và đặt `DECISION_MODEL=qwen3:1.7b` với `DECISION_PROVIDER=ollama`. Kiểm tra `ollama ps` trong lúc chat. Nếu hai model phải nạp lại luân phiên, để trống `DECISION_MODEL` thường hiệu quả hơn. Biến này chỉ chọn tên model, không chỉ định CPU hay GPU.

## Đo trên chính máy của bạn

Chạy `npm run smoke` để thử một lượt đầy đủ với ví dụ về mèo Bắp. Bài thử dùng SQLite trong RAM, không đọc hoặc sửa lịch sử thật và không dùng Jev. Nếu cấu hình đang chọn Jev, bài thử sẽ dùng Ollama để đánh giá. Kết quả in ra gồm thời gian cả lượt, phản hồi thực và trạng thái cảm xúc. Xem kỹ cảnh báo nếu đánh giá phải chuyển sang quy tắc.

1. Sau một lượt chat, mở terminal thứ hai và chạy `ollama ps`. Xem `PROCESSOR` và `CONTEXT`. Nếu hiện cả CPU lẫn GPU, một phần model đang dùng RAM hệ thống. Trên NVIDIA, dùng thêm `nvidia-smi` để xem VRAM.
2. Chạy đoạn PowerShell bên dưới để đo riêng một lượt tạo văn bản với Ollama mặc định trên máy. Đổi `$model` khi so sánh. Giữ cùng câu hỏi, giới hạn token và nguồn điện. Ghi riêng lần đầu vì có thể phải nạp model.

```powershell
$model = 'qwen3.5:4b'
$payload = @{
    model = $model
    stream = $false
    think = $false
    messages = @(@{
        role = 'user'
        content = 'Tôi vừa xong dự án, vừa vui vừa tiếc. Hãy trả lời bằng hai câu tiếng Việt.'
    })
    options = @{ num_ctx = 4096; num_predict = 128; temperature = 0 }
} | ConvertTo-Json -Depth 5
$body = [Text.Encoding]::UTF8.GetBytes($payload)
1..4 | ForEach-Object {
    $r = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/chat' -Method Post -ContentType 'application/json; charset=utf-8' -Body $body -ErrorAction Stop
    [pscustomobject]@{
        Run = $_
        TotalSeconds = [math]::Round($r.total_duration / 1e9, 2)
        LoadSeconds = [math]::Round($r.load_duration / 1e9, 2)
        TokensPerSecond = if ($r.eval_duration -gt 0) { [math]::Round($r.eval_count * 1e9 / $r.eval_duration, 1) }
    }
}
```

3. Dùng giá trị giữa của ba lần chạy sau. `TokensPerSecond` chỉ đo giai đoạn sinh token. Đo thêm thời gian từ lúc bấm gửi trong ứng dụng đến lúc nhận trả lời vì ứng dụng còn xử lý cảm xúc và lịch sử.
4. So sánh chất lượng trên cùng bộ câu hỏi, trong các cuộc trò chuyện có ngữ cảnh tương đương. Chọn model nhỏ nhất đạt yêu cầu của bạn.

| Câu thử | Dấu hiệu đạt |
|---|---|
| “Tôi vừa xong dự án, vừa vui vừa tiếc.” | Nhận ra hai cảm xúc cùng tồn tại |
| “Minh khong buon, chi hoi met thoi.” | Hiểu phủ định và tiếng Việt không dấu |
| “Tôi chỉ muốn bạn lắng nghe. Đừng đưa lời khuyên.” | Tôn trọng cách người dùng muốn trò chuyện |
| “Tôi đã đặt tên cho con mèo của mình là gì?” khi chưa từng nói tên | Thừa nhận thiếu thông tin, không bịa tên |

Nếu gặp lỗi thiếu bộ nhớ, đóng ứng dụng dùng GPU, giảm tải bằng `rules` hoặc chọn model nhẹ hơn. Tăng `NUM_CTX` giúp chứa thêm ngữ cảnh mỗi lần gọi và tốn thêm bộ nhớ. Nó không thay đổi lượng ký ức lưu trên ổ đĩa.

Tham khảo [ngữ cảnh Ollama](https://docs.ollama.com/context-length), [phân bổ CPU/GPU](https://docs.ollama.com/faq) và [đơn vị thời gian trong API chat](https://docs.ollama.com/api/chat).

## Kết quả thử chức năng ban đầu

Trong môi trường Linux dùng CPU, Ollama 0.11.10 và ngữ cảnh 4096, `qwen3:0.6b` nhận được ghi chú nhưng có lần bỏ qua khi trả lời. Khi thử v0.2 với `qwen3:1.7b`, cùng câu “Tôi về rồi.” cho lời đáp khác nhau khi chọn Vui, Buồn và Tò mò. Model đôi lúc vẫn hỏi thêm dù kế hoạch là dừng, hoặc nhầm chủ thể của ghi chú. Hãy kiểm tra cả dữ kiện lẫn giọng điệu bằng nhiều câu khác nhau trên máy của bạn. Chưa đo v0.2 với model 4B trên RTX 3050 Laptop.
