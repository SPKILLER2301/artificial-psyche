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

## Nocta

Nếu đang dùng [Nocta Qwen3.5 4B RP](https://huggingface.co/Vzdorrr/Nocta-Qwen3.5-4B-RP-GGUF) để chat, bạn có thể giữ Nocta và giao phần đánh giá cho [Tev1](https://ollama.com/library/tev1:0.8b). Trong PowerShell, kiểm tra Ollama từ 0.35.0 trở lên. Bỏ qua lệnh tải nếu model tương ứng đã có trên máy.

```powershell
ollama --version
ollama list
ollama pull hf.co/Vzdorrr/Nocta-Qwen3.5-4B-RP-GGUF
ollama pull tev1:0.8b
```

Đặt các giá trị sau trong `.env`. Nếu đã tải một bản Nocta có tag riêng, dùng đúng tên trong `ollama list` cho `CHAT_MODEL`.

```dotenv
CHAT_MODEL=hf.co/Vzdorrr/Nocta-Qwen3.5-4B-RP-GGUF
DECISION_PROVIDER=systemone
DECISION_MODEL=tev1:0.8b
NUM_CTX=4096
```

Chạy `npm.cmd run doctor` rồi `npm.cmd start`. Trên GPU 6 GB, theo dõi `ollama ps` trong lúc chat. Nếu máy nạp lại hai model liên tục hoặc trả lời quá chậm, giữ Nocta, đặt `DECISION_PROVIDER=rules`, xóa giá trị của `DECISION_MODEL` và khởi động lại.

Trong bảng bên phải, vào **Cách trò chuyện** và chọn **Mây · Anh / em**. Thử lần lượt “Anh về rồi, hôm nay em có gì vui?” và “Anh đang mệt, đừng trêu hay hỏi thêm nhé.” Kiểm tra xem Mây có xưng em, gọi bạn là anh rồi dừng trêu và tôn trọng yêu cầu ở lượt sau. Thử lại với vài cách diễn đạt để đánh giá model.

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
| `systemone` | Muốn model chuyên đánh giá trên máy, mặc định `tev1:0.8b` | Cần thêm bộ nhớ. Dùng tin hiện tại và tối đa một tin trước của bạn, không cần khóa và không gọi Jev |
| `rules` | CPU yếu, cần phản hồi nhanh hoặc đang đo riêng phần hội thoại | Luật cố định có thể bỏ sót mỉa mai và tiếng Việt không dấu |
| `jev` | Muốn thử đánh giá có kiểu dữ liệu của TypeSafe | Cần Internet và khóa API. Dữ liệu trong yêu cầu đánh giá được gửi ra ngoài máy và có thể phát sinh [chi phí](https://typesafe.ai/pricing) |

Với `DECISION_PROVIDER=ollama`, có thể thử `qwen3:1.7b` làm model phụ hoặc để trống `DECISION_MODEL` để dùng chung model chat. Với `systemone`, để trống sẽ chọn Tev1. Biến này chỉ chọn tên model, không chỉ định CPU hay GPU.

## Đo trên chính máy của bạn

Để so sánh toàn bộ lượt chat với hai cách đánh giá trên máy, chạy `npm.cmd run compare` theo [hướng dẫn thử Tev1 và quy tắc](trials.md). Các bước bên dưới dành cho việc đo riêng model chat.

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

Với v0.3, đã chạy thử trên CPU Linux bằng Ollama 0.40.22, Tev1 0.8B để đánh giá và Qwen3 1.7B để chat. Trong bài thử có ghi chú, Mây trả lời đúng tên mèo là Bắp. Khi thử thêm với chế độ quy tắc, model nhỏ đôi lúc dùng nguyên câu ví dụ, nhầm chủ thể, hiểu sai lời phủ định không dấu hoặc vẫn hỏi thêm. Hãy thử lại đoạn hội thoại trên model của bạn. Chưa đo cấu hình Nocta và Tev1 trên RTX 3050 Laptop.

Ở v0.9, đã thử lại bốn câu trên với Qwen3 1.7B, CPU Linux, chế độ bạn bè và đánh giá bằng quy tắc. Model nhận ra cảm xúc lẫn lộn của câu đầu. Với câu không dấu, có lúc model hiểu là mệt nhưng tự suy diễn thêm rằng người dùng khó chịu. Model cũng từng hỏi vị trí khi người dùng chỉ cần được lắng nghe và tự đặt tên cho mèo khi không có ghi chú. Đừng cung cấp thông tin riêng nếu không cần thiết. Kiểm tra trích dẫn chỉ áp dụng cho lượt tra cứu. Khi thử giọng Anh / em với sở thích guitar, ứng dụng đã dùng câu dự phòng sau khi model suy đoán về người tập. Chưa thử phiên bản này trên Nocta.

<a id="embedding"></a>
## Tìm ký ức theo nghĩa trên máy

Với RTX 3050 Laptop 6 GB, hãy thử trước bằng model chat hiện tại, ngữ cảnh 4096 và quy tắc mặc định cho ký ức. Không cần cài thêm gì. Nếu muốn thử độ liên quan của ký ức trên cùng câu hỏi, mở PowerShell trong thư mục dự án và dừng máy chủ cũ trước.

```powershell
ollama pull qwen3-embedding:0.6b
$env:EMBEDDING_MODEL = "qwen3-embedding:0.6b"
npm.cmd run doctor
npm.cmd start
```

Gói model khoảng 639 MB trên máy thử. Mây gọi Ollama trên máy khi có mục trong sổ cần tìm. Lần đầu có thể chậm do nạp model và tạo chỉ mục. Nếu Ollama liên tục đổi model qua lại, dừng máy chủ, chạy `Remove-Item Env:EMBEDDING_MODEL` rồi khởi động lại. Để lưu lâu dài, đặt `EMBEDDING_MODEL=qwen3-embedding:0.6b` trong `.env`. Xóa giá trị này để trở lại tìm từ khóa.

Tùy chọn độc lập `MEMORY_EXTRACTOR=chat` cho phép model chat hiện tại, kể cả Nocta, phân loại thêm một số tin ngắn khi quy tắc chưa nhận ra. Mỗi lần phân loại có thể thêm một lượt suy luận sau khi tạo lời đáp. Bạn vẫn duyệt nội dung trước khi lưu. Để giảm độ trễ, giữ `MEMORY_EXTRACTOR=rules`. Không tùy chọn nào cần khóa API.

Trên CPU Linux, thử với Qwen3 1.7B và Qwen3 Embedding 0.6B đã tìm đúng ký ức piano, mèo Bắp và cột mốc dự án sau khi xóa lịch sử thử nghiệm rồi mở lại SQLite. Đây là ba ví dụ có cả quy tắc theo chủ đề. Chưa đo tốc độ hay độ chính xác trên Nocta với RTX 3050.

### Thử giảm tải VRAM trên máy 6 GB

Nếu `nvidia-smi` báo chỉ còn vài chục MiB trống, bạn có thể yêu cầu Ollama đặt riêng embedding lên CPU. Dừng Mây bằng Ctrl+C, kiểm tra các ứng dụng khác không dùng chung model này rồi thử trong PowerShell.

```powershell
ollama stop qwen3-embedding:0.6b
$env:EMBEDDING_DEVICE = "cpu"
npm.cmd start
```

Nhắn một câu liên quan tới một dữ kiện đang hoạt động trong sổ trải nghiệm. Dùng `ollama ps` và `nvidia-smi` ở cửa sổ khác để kiểm tra thiết bị thực tế và lượng VRAM trống. Biến này chỉ yêu cầu `num_gpu=0` trên `/api/embed`. Hiệu quả còn tùy phiên bản Ollama và runner. Giữ `EMBEDDING_DEVICE=cpu` trong `.env` nếu có lợi. Để quay lại, dừng ứng dụng, chạy `Remove-Item Env:EMBEDDING_DEVICE` nếu đã đặt trong PowerShell, đặt `EMBEDDING_DEVICE=auto` trong `.env` rồi nạp lại model.

`NUM_CTX` của ứng dụng không điều khiển context của Tev1 qua System One. Từ v0.10, một lần gọi System One có thêm ba câu hỏi ngữ cảnh. Điều này có thể tăng độ trễ. Dùng `npm.cmd run dialogue` để đo trên máy. Nếu bộ nhớ vẫn quá sát, có thể tắt embedding bằng cách xóa giá trị `EMBEDDING_MODEL` và dùng tìm kiếm từ khóa.
