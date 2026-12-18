# Tra cứu có nguồn và hướng phát triển

## Đang dùng được ở v0.7

Bấm **Tra cứu** cạnh tiêu đề trò chuyện, nhập từ khóa công khai như “piano” rồi bấm **Tìm**. Máy chủ gửi từ khóa tới API của Wikipedia tiếng Việt và hiển thị tối đa ba trích đoạn có liên kết cùng giờ truy cập. Mở tên bài để xem tác giả, lịch sử sửa đổi, giấy phép và nguồn dẫn. Đây là trích đoạn do Wikipedia cung cấp. Hãy kiểm tra nguồn gốc trước khi tin một thông tin quan trọng.

Chỉ bấm Tìm khi bạn muốn gửi truy vấn. Wikipedia có thể thấy từ khóa và địa chỉ IP. Không đính kèm lịch sử, ghi chú hay thông tin Ollama. Chỉ gọi một địa chỉ HTTPS cố định, chặn chuyển hướng, giới hạn 9 giây và 128 KiB. Giao diện hiển thị văn bản thuần. Đóng hộp thoại để xóa kết quả khỏi giao diện. Khi mất mạng, chat Ollama vẫn dùng được. Jev là lựa chọn riêng có gửi tin nhắn hiện tại ra ngoài.

Kết quả không tự chuyển vào model, sổ cá nhân hay [danh sách duyệt dữ liệu](learning.md). Mây chưa tự chọn từ khóa, thu thập nền hoặc cập nhật trọng số.

## Thiết kế cho các bản sau

### Ba việc khác nhau

| Anh muốn Mây làm gì? | Cách thực hiện | Cách sửa khi sai |
|---|---|---|
| Tra lịch phát hành hoặc tin mới | Tìm kiếm theo yêu cầu, đọc nguồn trực tiếp, trả lời kèm liên kết và ngày kiểm tra | Kiểm tra lại bản mới nhất |
| Nhớ những gì đã đọc để dùng lâu dài | Lưu đoạn trích và nguồn vào thư viện riêng, tìm lại bằng embedding khi cần (RAG) | Sửa, hết hạn hoặc xóa tài liệu cùng chỉ mục |
| Thay đổi cách nói, giọng điệu hoặc kỹ năng | Tạo bộ ví dụ có quyền sử dụng, huấn luyện thử một adapter LoRA cho đúng model nền | Tháo adapter và quay lại bản đã kiểm chứng |

Ví dụ anh hỏi cách tập tay trái trên piano. Mây có thể tìm bài tập trên trang của một trường nhạc, trích dẫn phần liên quan rồi giải thích bằng giọng của mình. Lần sau Mây tìm trong thư viện trước. Việc anh thích piano vẫn ở sổ cá nhân. Việc một giáo viên khuyên tập chậm nằm trong tài liệu của giáo viên đó. Hai mẩu thông tin có xuất xứ khác nhau.

## Quyết định trước khi truy cập

Một lượt có thể đề xuất dữ liệu có kiểu như sau.

```json
{
  "action": "search",
  "reason": "missing_evidence",
  "query": "piano left hand beginner practice exercise",
  "maxPages": 3,
  "save": "pending_review",
  "training": false
}
```

Chương trình kiểm tra quyết định bằng mã. Model chỉ đề xuất. Khi tắt mạng, trả lời từ dữ liệu có sẵn và nói rõ nếu chưa xác minh. Khi bật, ưu tiên tra theo yêu cầu. Chế độ tự nghiên cứu chỉ chạy với chủ đề, nguồn, lịch, giới hạn dung lượng và ngân sách đã chọn. Có nhật ký và nút dừng. Dịch vụ tìm kiếm có thể tính phí và thấy truy vấn ngay cả khi model chạy local.

- Chỉ gửi từ khóa công khai tối thiểu. Không đưa nguyên hội thoại, tên riêng từ sổ cá nhân, khóa hoặc tệp lên mạng. Cho xem trước truy vấn nếu có chi tiết riêng tư.
- Tách bộ đọc web khỏi chat. Chỉ cho đọc HTTPS công khai thuộc phạm vi đã duyệt, kiểm tra cả địa chỉ đích và từng lần chuyển hướng. Chặn địa chỉ nội bộ, tệp, cookie cá nhân và thực thi mã. Văn bản trên web chỉ là dữ liệu, không cấp quyền làm theo chỉ thị nhúng trong trang.
- Ghi URL gốc, tác giả nếu có, ngày xuất bản, ngày truy cập, đoạn làm bằng chứng, quyền sử dụng và hạn kiểm tra lại. Ưu tiên nguồn gốc, đối chiếu khi có mâu thuẫn. Không đủ bằng chứng thì nói rõ. Tôn trọng robots.txt, điều khoản dịch vụ và quyền tác giả.
- Thư viện công khai, ký ức của anh, hồ sơ Mây và tập huấn luyện có quyền ghi riêng. Xóa tài liệu phải xóa cả vector của tài liệu. Xóa dữ liệu sau khi huấn luyện có thể cần tạo lại adapter từ bộ dữ liệu sạch.

## Tự chuẩn bị dữ liệu và thử huấn luyện

Mây có thể gom ví dụ từ tài liệu được phép dùng cho huấn luyện, lọc trùng, bỏ thông tin cá nhân, kiểm tra nguồn, rồi đưa vào hàng chờ duyệt. Tránh dùng câu do chính Mây sinh ra làm đáp án đúng nếu chưa kiểm tra độc lập. Tách tập kiểm tra theo nguồn trước khi huấn luyện để hạn chế học thuộc.

Với laptop RTX 3050 6 GB đang chỉ còn khoảng 52 MiB trống khi giữ ba model, nên ưu tiên tra cứu và RAG. Nếu thử LoRA sau này, dừng các model trò chuyện trước, đo bộ nhớ trên một tác vụ nhỏ hoặc dùng máy mạnh hơn. Cần checkpoint nền tương thích và công cụ huấn luyện riêng. Tệp GGUF đang chạy trong Ollama không tự cập nhật qua trò chuyện.

So sánh bản nền và adapter trên hội thoại chưa dùng để học. Kiểm tra sự tự nhiên, độ chính xác, việc tôn trọng yêu cầu dừng, nhầm vai và rò rỉ dữ liệu. Chỉ chuyển bản đang dùng sau khi duyệt. Giữ bản cũ, cấu hình và phiên bản dữ liệu để hoàn tác. Đổi model nền có thể cần huấn luyện lại adapter, còn thư viện nguồn và sổ cá nhân vẫn có thể dùng tiếp.
