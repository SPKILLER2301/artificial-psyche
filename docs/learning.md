# Chọn dữ liệu cho Mây

Bản 0.7 có hai nơi dùng [bộ lọc](../learning-policy.json). Khi trò chuyện, Mây kiểm tra trước khi đề xuất hoặc tự lưu ký ức mới. Khi chuẩn bị dữ liệu ngoài, lệnh `curate` tạo danh sách các dòng cần đọc lại. Không có bước tải dữ liệu, huấn luyện, hay tự đưa mẫu vào lời nhắn.

## 1. Kiểm tra với dữ liệu giả lập

Trong thư mục dự án, chạy lệnh sau bằng PowerShell.

```powershell
npm.cmd run curate -- docs/samples.jsonl
```

Kết quả `pendingReview` có dòng 1, 2, 3 theo độ ưu tiên giảm dần. `rejected.excluded` bằng 2 vì dòng 4 nói về bầu cử và dòng 5 dạy lập trình game, dù nhãn khai báo là hài hước và game. Lệnh chỉ in số dòng, nhãn, độ ưu tiên, cờ người lớn và tổng số loại theo lý do. Mở tệp nguồn để đọc lại từng dòng trước khi quyết định sử dụng.

## 2. Chuẩn bị tệp riêng

Dùng [mẫu JSONL](samples.jsonl), lưu bản riêng ở `data/samples.jsonl` theo UTF-8. Mỗi dòng là một đối tượng JSON độc lập. Giới hạn 5 MB mỗi tệp. Thay đường dẫn trong lệnh trên bằng đường dẫn tệp của bạn. Thư mục `data` được Git bỏ qua.

| Trường | Cách điền |
|---|---|
| `text` | Tối đa 1.500 ký tự. Bỏ thông tin cá nhân, khóa và chỉ thị nhúng trước khi nhập. |
| `source`, `license`, `rightsConfirmed` | Ghi rõ nguồn gốc và quyền sử dụng. Chỉ đặt `true` khi đã kiểm tra quyền dùng cho mục đích này. |
| `topics` | Mảng ít nhất một nhãn trong `priorities`. Nhãn phát hiện trong văn bản được bổ sung vào nhãn người nhập khai báo. |
| `darkLevel` | Bắt buộc với `dark_humor`. Tự đánh giá từ 1 (tự trào nhẹ), 2 (phi lý, hơi đen), 3 (cay nghiệt) đến 4 (rất nặng). Mặc định loại trên 2. |
| `adultsOnly`, `consentConfirmed` | Với `adult_topics`, gồm cả NSFW, cần xác nhận cả hai là `true`. Loại khi tuổi hoặc sự đồng thuận không rõ. |

Không đưa dữ liệu riêng tư của người khác, nội dung bóc lột, liên quan trẻ vị thành niên, cổ súy tự hại, kích động thù ghét hoặc chế giễu nạn nhân thật vào tập mẫu. Hài đen nên nhắm vào tình huống giả tưởng. Đọc lại ngữ cảnh, nhất là tiếng lóng, mỉa mai và câu đùa nhiều nghĩa. Bộ lọc dùng từ khóa tiếng Việt và Anh có thể lọt nội dung hoặc loại nhầm. Các xác nhận là khai báo của người chuẩn bị dữ liệu. Công cụ không tự xác minh tuổi, quyền, đồng thuận hay mức độ của câu đùa.

Lý do từ chối gồm `format` (sai JSON), `text`, `topics`, `rights`, `consent`, `sensitive`, `darkLevel`, `excluded` (chủ đề đặt bằng 0), `duplicate` (trùng sau chuẩn hóa chữ và dấu). Nếu một mẫu có nhiều nhãn, lấy trọng số thấp nhất. Thang này dùng để xếp thứ tự duyệt.

## 3. Điều chỉnh ưu tiên

Sau khi chạy Mây lần đầu, sao chép tệp nếu chưa có bản riêng.

```powershell
if (-not (Test-Path .\data\learning-policy.json)) {
    Copy-Item .\learning-policy.json .\data\learning-policy.json
}
```

Giữ đủ tên các chủ đề. Chỉnh trọng số từ 0 đến 1 và `maxDarkHumor` từ 0 đến 4, lưu rồi khởi động lại. Mặc định ưu tiên giao tiếp, tâm lý, quan hệ và hài hước. Chính trị, lập trình và toán nâng cao có trọng số 0. Giá trị 0 loại chủ đề được nhận diện khỏi hàng duyệt và bước suy ra ký ức. Đặt `maxDarkHumor` bằng 0 để bỏ hài đen khỏi hàng duyệt và yêu cầu model chỉ đùa nhẹ.

## 4. Ký ức trong chat

Mây vẫn có thể trò chuyện về chủ đề bị loại. Nội dung người lớn, hài đen và các lượt được đánh dấu **Tán tỉnh nhẹ** không tự trở thành ký ức suy ra. Ghi chú bạn chủ động ghim và ký ức cũ vẫn giữ nguyên. Tin nhắn và câu trả lời thành công vẫn nằm trong lịch sử SQLite trên máy. Bộ lọc không xóa lịch sử, không lọc mọi lời đáp của model và không thay đổi cách [Jev nhận tin hiện tại](setup.md#jev) nếu bạn bật dịch vụ đó.

[Tra cứu và hướng phát triển huấn luyện](internet.md) · [Trở lại hướng dẫn](guide.md)
