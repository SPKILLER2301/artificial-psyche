# Model Inspector · v0.14.2

Chạy trong PowerShell, tại thư mục dự án. Bật Ollama trước. Không cần khởi động giao diện chat.

```powershell
ollama list
npm.cmd run inspect
```

Lệnh dùng model trong `.env` và tám tin của `dialogue -- --continuity`. Mở đường dẫn HTML in cuối màn hình. Hoặc mở thư mục `reports` và chọn tệp `inspect-*.html` mới nhất. Báo cáo chạy ngoại tuyến trên trình duyệt, có nháp gốc, câu sau khi rút gọn nếu có, chỉ dẫn sửa, bản viết lại và câu thực sự được hiển thị. Những lượt chỉ đối chiếu dữ kiện hoặc sở thích không có nháp.

## So sánh

Dùng đúng tên từ `ollama list`. Lệnh này không tải thêm model. Ví dụ khi đã có cả hai model trên máy:

```powershell
npm.cmd run inspect -- "--models=hf.co/Vzdorrr/Nocta-Qwen3.5-4B-RP-GGUF:latest,qwen3.5:4b"
```

Mỗi model bắt đầu bằng một cơ sở dữ liệu trống trong RAM. Các model chạy tuần tự với cùng tin đầu vào và seed 23. Lịch sử sau từng lượt phụ thuộc vào câu trả lời của chính model đó. Khi cần so sánh riêng phần sinh câu, thêm `--rules-only` để dùng cùng bộ quy tắc thay cho model đánh giá. Dùng `--standard` để chạy bộ tình huống guitar, kiểm tra nhận định, trêu đùa và góp ý. Nếu một model lỗi, lệnh báo lỗi và vẫn tạo báo cáo cho các model hoàn tất.

## Thử cách lấy mẫu

```powershell
npm.cmd run inspect -- --temperature=0.6 --top-p=0.9 --top-k=40 --repeat-penalty=1.1
```

| Tham số | Khoảng thử | Tác dụng |
|---|---|---|
| temperature | 0–2 | Tăng độ đa dạng khi tăng nhiệt độ |
| top-p | 0–1 | Giới hạn tổng xác suất của nhóm token được xét |
| top-k | 0–200, số nguyên | Giới hạn số token ứng viên |
| repeat-penalty | 0,1–3 | Trên 1 làm giảm xu hướng lặp token |

Mặc định temperature là 0,4. Ba giá trị còn lại do model và Ollama quyết định nếu bỏ trống. Thử lần đầu với cấu hình mặc định, sau đó đổi từng thông số một. Thông số chỉ áp dụng cho lần kiểm tra này, không sửa `.env`, model ra quyết định hoặc cấu hình chat.

## Đọc số liệu

- Độ trễ là thời gian xử lý toàn lượt, kể cả đánh giá, viết lại và lưu vào RAM. Lần gọi chat đầu có thể tốn thời gian nạp model. Trung vị bỏ lần gọi đầu và các lượt không sinh câu.
- Tỷ lệ dự phòng tính trên mọi lượt, bao gồm lượt đối chiếu tại máy. Tỷ lệ viết lại, lặp và nghi thiếu căn cứ tính trên các lượt có sinh câu.
- Cờ lặp so nháp đầu với câu Mây đã gửi ở lượt liền trước. Cờ thiếu căn cứ chỉ tìm vài mẫu như dựng cảnh khi chào hoặc khen trình độ khi mới biết sở thích. Có thể báo nhầm hoặc bỏ sót. Đừng dùng số này để khẳng định tỷ lệ bịa thông tin thực tế.
- Khi bản đầu đã hợp lý nhưng bị loại, xem lý do trước khi quyết định đổi model hoặc huấn luyện. Hãy đọc cả câu cuối để kiểm tra lời sửa có giữ được ý định không.

Inspector không mở SQLite thật, không dùng Jev, không tra web và không bật tán tỉnh. Phần ghi nháp chỉ dùng trong bài thử. Báo cáo là tệp văn bản HTML không mã hóa, nằm trong thư mục được Git bỏ qua. Chỉ chia sẻ sau khi đọc lại. Xóa tệp khi không cần nữa.

## Đo độ trễ từng bước

Từ v0.14.2, mỗi lượt trong terminal và HTML có thời gian từng bước, làm tròn đến mili giây. Bước bị bỏ qua sẽ không xuất hiện. “Đánh giá” gồm kiểm tra model quyết định và đọc cảm xúc. “Tìm ký ức” gồm xếp hạng và gọi embedding nếu có dữ liệu. “Nháp” và “Viết lại” đo từng lần sinh câu. “Ghi nhớ” gồm xét nội dung và lưu lượt vào RAM. Tổng lượt còn gồm kiểm tra model chat và chuẩn bị ngữ cảnh.

Nếu thấy cảnh báo chuyển sang từ khóa, thử đặt `EMBEDDING_DEVICE=cpu` trong `.env` và kiểm tra bằng `ollama ps`. Mặc định Mây chờ tìm theo nghĩa tối đa 5 giây, kể cả lúc nạp model embedding. Có thể chỉnh `RETRIEVAL_TIMEOUT_MS` từ 500 đến 60000. Giới hạn này không áp dụng cho toàn bộ lượt.

Chạy lại cùng bộ tin và cùng tham số sau khi nạp model. Kiểm tra cả câu cuối, vì việc giữ phần lắng nghe và bỏ câu hỏi thừa có thể giảm lượt gọi mà vẫn làm đổi ý. Cờ thiếu căn cứ cũng đánh dấu một số câu gán hoạt động gần đây cho người nhắn. Cờ dựa trên mẫu từ nên vẫn cần đối chiếu ngữ cảnh.
