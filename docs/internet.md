# Tra cứu trong chat và thư viện nguồn

Từ v0.8, bạn có thể nhờ Mây tìm ngay trong ô chat. Không cần thêm model hoặc khóa API. Mây dùng Wikipedia tiếng Việt cho kiến thức và mục **New Releases** của Steam cho game mới.

## Chọn quyền tra cứu

Mở bảng bên phải và tìm **Tra cứu trong chat**. Trên điện thoại, bấm biểu tượng ở góc phải. Tải lại trang sẽ trở về **Hỏi trước khi tra**.

| Chế độ | Khi bạn nhắn tin |
|---|---|
| Hỏi trước khi tra | Xem và sửa từ khóa trước khi gửi tới Wikipedia. Với Steam, xem tên danh sách. Bấm **Đồng ý tra**, **Bỏ qua tra cứu** hoặc đóng hộp thoại để sửa lại tin. |
| Tự tra chủ đề công khai | Có thể tự tra một số chủ đề nhận diện được như piano, Sao Hỏa, anime và cờ vua, hoặc lấy danh sách game mới. Chủ đề khác có thể cần duyệt. |
| Tắt tra cứu trong chat | Không gọi Wikipedia hoặc Steam từ chat. Vẫn có thể dùng nguồn đã lưu. Nút tra riêng và cài đặt Jev hoạt động độc lập. |

## Câu nên thử

- “Em tìm giúp anh về piano nhé.” Mây tách từ khóa **piano** và tra trực tiếp khi được phép. Có thể nhắn không dấu.
- “Piano là gì?” Mây tìm trong thư viện trước. Muốn tra mới, yêu cầu rõ “Tra cứu piano”.
- “Vì sao piano có nhiều phím?” Ở chế độ tự tra, với một số câu hỏi mở có chủ đề nhận diện được, Mây thử trả lời trên máy trước. Nếu bản nháp có cụm như “không chắc”, Mây có thể tra chủ đề rồi trả lời một lần. Việc nhận diện bằng từ khóa có thể sai và không đo được độ chắc chắn thực của model.
- “Em biết game nào mới ra gần đây không?” Mây lấy tối đa ba tựa từ mục game mới của Steam, kèm liên kết cửa hàng. Danh sách này không xếp hạng theo gu cá nhân và không bao quát mọi nền tảng.
- “Anh thích tự tập đàn piano.” Nếu đủ tò mò, Mây có thể gợi ý **Tra thêm về piano**. Bấm gợi ý để điền vào ô chat, rồi gửi khi bạn muốn.

Mây chỉ hỗ trợ hai nguồn trên, chưa duyệt web tùy ý, chưa theo dõi tin tức hoặc tìm kiếm khi bạn vắng mặt. Khi Mây không nhận ra ý định, thử câu ngắn “Tra cứu …” hoặc dùng nút **Tra cứu** cạnh tiêu đề. Công cụ tra riêng chỉ hiển thị trích đoạn, đóng hộp thoại sẽ xóa kết quả khỏi giao diện.

## Đọc nguồn và lưu trên máy

Mở phần nguồn dưới câu trả lời để xem trích đoạn, thời điểm truy cập và liên kết. Với Wikipedia, model chat trên máy tóm tắt tối đa ba trích đoạn. Ứng dụng kiểm tra số tham chiếu và một số lỗi thường gặp, có thể hiện trích nguyên văn thay cho bản tóm tắt. Hãy đối chiếu bản gốc. Dấu [1] chỉ vị trí nguồn và không bảo đảm mọi diễn giải đều đúng.

Bấm **Lưu trích đoạn** để thêm một bài Wikipedia vào **Thư viện nguồn**, tối đa 32 bài. Thư viện khớp theo tên bài, với kết quả đầu còn khớp theo từ khóa đã tra. Bài lưu có thể cũ. Nguồn Steam thay đổi liên tục nên chỉ giữ trong lịch sử. Muốn cập nhật bài đã lưu, bỏ bản cũ khỏi thư viện rồi tra và lưu lại. Xóa lịch sử vẫn giữ thư viện. Bỏ một nguồn khỏi thư viện vẫn giữ trích đoạn trong lịch sử cũ.

## Quyền riêng tư

Wikipedia nhận từ khóa và có thể thấy IP. Steam nhận yêu cầu tới một danh sách cố định, không kèm từ khóa. Cả hai không nhận lịch sử hay ghi chú đính kèm. Tránh gõ thông tin riêng vào truy vấn. Nếu bật [Jev](setup.md#jev), tin nhắn hiện tại vẫn có thể được gửi đến TypeSafe theo cấu hình đánh giá cảm xúc.

Lượt tra trong chat, gồm câu hỏi, lời đáp, từ khóa và trích đoạn, nằm trong SQLite và các bản sao lưu chưa mã hóa. Mây tách dữ liệu này khỏi sổ trải nghiệm và [tập mẫu cần duyệt](learning.md). Mỗi lượt tra chỉ gọi một địa chỉ HTTPS cố định, từ chối chuyển hướng, giới hạn 9 giây và 128 KiB. Khi mất kết nối, Mây báo chưa xác minh được.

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
