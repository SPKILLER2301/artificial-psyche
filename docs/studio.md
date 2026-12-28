# Dataset Studio · v0.16

Xem [Training Lab](training.md) để chọn nhiều tệp cùng lúc và chia ba tập trước khi huấn luyện.

Chạy `npm.cmd start`, mở [Studio](http://127.0.0.1:3210/studio) hoặc chọn **Ký ức → Dataset Studio**. Dùng đúng cổng đã cấu hình. Studio chạy trên máy và không cần Ollama để biên tập mẫu.

## Thử trong vài phút

1. Chọn **Nhập ZIP / JSONL** rồi mở [docs/studio-demo.jsonl](studio-demo.jsonl) trong thư mục dự án. Ba ví dụ này do dự án soạn để thử quy trình, cho phép sử dụng và chỉnh sửa. Ghi nguồn “Artificial Psyche, studio-demo” và quyền “Cho phép dùng và chỉnh sửa”. Chọn **Kiểm thử**.
2. Các mẫu vào thư viện dưới dạng nháp. Chọn một mẫu, đọc các lượt và sửa câu của Mây. Nhãn cảm xúc, phong cách, mức thân thiết mô tả cả mẫu. **Thêm lượt** nối một cặp tin. Phương án cần tránh chỉ áp dụng cho lần đáp cuối.
3. Kiểm tra sự đồng thuận, nguồn, quyền sử dụng và dữ liệu nhận dạng. Chọn **Duyệt mẫu** để đưa vào danh sách đủ điều kiện. Lưu nháp lại sẽ bỏ duyệt. Nếu mở hai tab cùng sửa, phiên bản cũ phải tải lại để tránh ghi đè.
4. Chọn **Xuất dữ liệu → Kiểm thử**. Nếu duyệt cả ba ví dụ, SFT có ba dòng, DPO có hai. Không trộn tệp kiểm thử vào dữ liệu huấn luyện. Xóa các ví dụ trong thư viện nếu chỉ muốn dùng thử.

## Định dạng

Tệp JSONL UTF-8, mỗi dòng một đối tượng. Giới hạn nhập JSONL rời là 1 MB và 1.000 dòng mỗi lần. Một mẫu có 1–12 cặp tin xen kẽ `user` rồi `assistant`, mỗi tin tối đa 1.500 ký tự. Chuyển đổi trước nếu bộ nguồn có vai system, tool hoặc cấu trúc khác.

- SFT dùng `messages` chứa toàn bộ hội thoại. Có thể thêm `rejected` dạng chuỗi khi nhập.
- DPO dùng `prompt` gồm lịch sử đến hết tin người dùng cuối, `chosen` và `rejected` mỗi bên là mảng một tin assistant khác nhau. Tải riêng DPO để giữ phương án cần tránh.
- Có thể nhập thêm `emotion`, `style`, `bond` dạng chữ. Nguồn, quyền, tập, xác nhận người lớn và mức hài đen lấy từ biểu mẫu nhập chung. Tách các nguồn khác nhau thành các tệp riêng. Nhãn quản lý và thông tin duyệt chỉ lưu trong SQLite, không ghép vào lời thoại khi xuất.

## Kiểm tra và lưu trữ

Studio so trùng chuỗi tin người dùng sau khi chuẩn hóa Unicode, hoa thường và khoảng trắng. Khi nhập, mẫu đầu tiên được giữ. Trên giao diện, dòng JSON sai hoặc vi phạm chính sách được tách ra khỏi các bản nháp hợp lệ. ZIP hỏng hoặc vượt giới hạn sẽ hủy cả lần nhập. Các mẫu có cùng câu mở đầu phải ở cùng tập. Những tin khớp bộ Inspector được dành cho kiểm thử. Bộ lọc không phát hiện hết câu diễn đạt lại, thông tin riêng tư hay lỗi hội thoại. Hãy tự kiểm tra trước khi duyệt.

[Chính sách](../learning-policy.json) áp dụng cả lúc lưu và xuất. Theo mặc định loại chính trị, lập trình và toán nâng cao. Nội dung người lớn cần xác nhận đủ tuổi và đồng thuận. Hài đen cần khai báo mức phù hợp. Không tự tải dữ liệu lên mạng hoặc huấn luyện model.

Bảng `studio` nằm trong `data/psyche.sqlite`, độc lập với tin nhắn và [mẫu một lượt](learning.md#dataset). Xóa lịch sử chat vẫn giữ dữ liệu Studio. Dùng `npm.cmd run backup` để giữ cả nháp và nhãn. Bản sao SQLite cũng chứa dữ liệu trò chuyện riêng tư. Chỉ chia sẻ JSONL đã kiểm tra khi cần.
