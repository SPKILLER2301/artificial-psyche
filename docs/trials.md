# Thử Tev1 và quy tắc trên cùng model chat

Bạn có thể dùng Nocta, Qwen hoặc model đã cấu hình trong `CHAT_MODEL`. Bài thử luôn chọn cách nói **Anh / em** và dùng tám tình huống mẫu. Nó không mở `data/psyche.sqlite`, gọi Jev hay thay đổi cấu hình chat. Nếu đã tùy chỉnh tính cách trong `data/personality.json`, cả hai bên dùng cùng bộ giá trị đó.

## Chạy trên Windows

Mở Ollama và vào thư mục dự án. Kiểm tra model chat có trong `ollama list`. Với Ollama từ 0.35.0, tải thêm Tev1 một lần nếu chưa có.

```powershell
ollama --version
ollama list
ollama pull tev1:0.8b
npm.cmd run compare
```

Terminal in tên model chat trước khi chạy. Nếu muốn đổi riêng model chat cho lần thử, đặt `$env:CHAT_MODEL` trong PowerShell theo đúng tên ở `ollama list`. Xem [ví dụ với Nocta](models.md#nocta). Không cần bật máy chủ Mây. Nếu chưa muốn tải Tev1, chạy `npm.cmd run compare -- --rules-only` để xem riêng lời đáp theo quy tắc.

Mỗi lần chạy tạo một tệp HTML trong `reports/`. Mở tệp mới nhất trong trình duyệt. Báo cáo không cần kết nối Internet. Trong PowerShell, có thể mở bằng lệnh sau khi bài thử hoàn tất.

```powershell
$report = Get-ChildItem .\reports\may-*.html | Sort-Object LastWriteTime -Descending | Select-Object -First 1
Invoke-Item -LiteralPath $report.FullName
```

## Đọc kết quả

1. Đọc tin nhắn và phần bối cảnh nếu có. Chọn A, B hoặc **Ngang nhau**. Có thể bỏ qua câu khó đánh giá. Bấm lại lựa chọn để bỏ phiếu đó. Hai bên được xáo riêng cho mỗi tình huống.
2. Chọn **Xem kết quả**. Mỗi bên hiển thị phản ứng mô phỏng, cường độ 0–4, dự định của Mây và thời gian. Phiếu chỉ nằm trong trang hiện tại, không dùng để huấn luyện. Tải lại sẽ mất lựa chọn và xáo lại vị trí.
3. Đọc riêng số cặp khác nhãn cảm xúc, khác cách đáp, khác chỉ dẫn và khác lời đáp. Cách đáp thay đổi khi ít nhất một trong bốn yếu tố thay đổi gồm hành động, giọng, độ dài dự kiến và việc hỏi thêm. Ví dụ, nếu anh yêu cầu được lắng nghe, hai nguồn có thể đánh giá cảm xúc khác nhau nhưng đều dẫn tới cùng một chỉ dẫn. Lời đáp vẫn có thể khác do model chat. Không nên quy mọi chênh lệch cho Tev1.
4. Đối chiếu lúc anh từ chối kể tiếp, lúc anh mệt và lúc hỏi về Bắp. Ưu tiên khả năng hiểu đúng ý, tôn trọng mong muốn và nhớ đúng chi tiết. Chỉ giữ Tev1 nếu bạn thấy lời đáp tốt hơn và độ trễ chấp nhận được.

## Cách đo

- Một lượt làm nóng được báo riêng. Sau đó mỗi bên nhận cùng tin nhắn, bối cảnh, trạng thái ban đầu và seed trong từng cặp. Hai bên chạy lần lượt và đổi thứ tự sau mỗi tình huống để giảm lợi thế bộ nhớ đệm.
- Cột **Đánh giá** đo thời gian lấy quyết định cảm xúc. **Cả lượt** tính từ khi bắt đầu đánh giá đến lúc có câu trả lời cuối, gồm tối đa một lần sửa cách diễn đạt. Thời gian kiểm tra danh sách model, ghi báo cáo và hiển thị giao diện nằm ngoài phép đo.
- Nếu một bên lỗi, báo cáo ghi rõ và loại cả cặp khỏi thống kê thời gian. Khi thử Tev1, ứng dụng không dùng kết quả quy tắc để thay cho một lần gọi lỗi. Khi chat thông thường, chế độ dự phòng vẫn hoạt động.
- Nếu model phải nạp lại liên tục trên GPU 6 GB, xem `ollama ps` trong terminal thứ hai. Thử đóng ứng dụng dùng GPU, rồi chạy lại cùng bộ câu trước khi kết luận.

## Một lần đo với Qwen3 1.7B trên v0.3.1

Môi trường Linux dùng CPU giới hạn hai lõi, RAM 8 GB, Node 24.22.3, Ollama 0.40.22, `qwen3:1.7b` và ngữ cảnh 4.096 token. Đã hoàn tất 8/8 tình huống. Lượt làm nóng mất 14,75 giây.

| Nguồn đánh giá | Trung vị đánh giá | Trung vị cả lượt |
|---|---:|---:|
| Quy tắc | Dưới 1 ms | 4,69 giây |
| Tev1 0.8B | 6,79 giây | 12,54 giây |

Hai bên chọn nhãn cảm xúc khác nhau ở 4/8 cặp, gửi chỉ dẫn ban đầu khác nhau ở 2/8 cặp và cho lời đáp khác nhau ở 5/8 cặp. Trong ba cặp, câu trả lời khác nhau dù chỉ dẫn ban đầu giống hệt nhau.

- Khi anh nói chỉ muốn có người ngồi cạnh, hai bên đều chọn lắng nghe và đáp “Ừ, em nghe đây.” Quy tắc nhận ra sự lo lắng, Tev1 chọn bình yên.
- Trong lần thử ban đầu, quy tắc hiểu lời mỉa mai về việc mất cả tuần làm việc là tin vui. Sau khi bổ sung dấu hiệu mất dữ liệu, hai bên đều chọn thất vọng, với cách đáp khác nhau.
- Cả hai nhớ đúng tên Bắp. Khi gợi chuyện về đàn piano, model nhỏ vẫn có lúc tự nhận đã tập một bản nhạc. Câu trả lời đôi khi dài hoặc lẫn vai người nói.

Đây là một phép thử nhỏ có dùng chính các tình huống trên để cải thiện quy tắc. Không dùng kết quả này để suy ra tỷ lệ chính xác chung hay dự báo tốc độ của Nocta trên RTX 3050. Hãy thử trên máy của bạn trước khi đổi cấu hình lâu dài.

![Màn hình chọn lời đáp trước khi xem nguồn đánh giá](trials.png)
