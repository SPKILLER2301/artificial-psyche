# Tra cứu trong chat và thư viện nguồn

Từ v0.8, bạn có thể nhờ Mây tìm ngay trong ô chat. Không cần thêm model hoặc khóa API. Mây dùng Wikipedia tiếng Việt cho kiến thức và từ v0.9 có thể tìm game mới trên Steam hoặc GOG.

## Chọn quyền tra cứu

Mở bảng bên phải và tìm **Tra cứu trong chat**. Trên điện thoại, bấm biểu tượng ở góc phải. Tải lại trang sẽ trở về **Hỏi trước khi tra**.

| Chế độ | Khi bạn nhắn tin |
|---|---|
| Hỏi trước khi tra | Xem và sửa từ khóa trước khi gửi tới Wikipedia. Với game, xem các cửa hàng sẽ được hỏi. Bấm **Đồng ý tra**, **Bỏ qua tra cứu** hoặc đóng hộp thoại để sửa lại tin. |
| Tự tra chủ đề công khai | Có thể tự tra một số chủ đề nhận diện được như piano, Sao Hỏa, anime và cờ vua, hoặc lấy danh sách game mới. Chủ đề khác có thể cần duyệt. |
| Tắt tra cứu trong chat | Không gọi Wikipedia, Steam hoặc GOG từ chat. Vẫn có thể dùng nguồn đã lưu. Nút tra riêng và cài đặt Jev hoạt động độc lập. |

## Câu nên thử

- “Em tìm giúp anh về piano nhé.” Mây tách từ khóa **piano** và tra trực tiếp khi được phép. Có thể nhắn không dấu.
- “Piano là gì?” Mây tìm trong thư viện trước. Muốn tra mới, yêu cầu rõ “Tra cứu piano”.
- “Vì sao piano có nhiều phím?” Ở chế độ tự tra, với một số câu hỏi mở có chủ đề nhận diện được, Mây thử trả lời trên máy trước. Nếu bản nháp có cụm như “không chắc”, chỉ nhắc lại đề bài hoặc thiếu ý chính ở một số câu hỏi, Mây có thể tra chủ đề rồi trả lời một lần. Việc nhận diện bằng từ khóa có thể sai và không đo được độ chắc chắn thực của model.
- “Em biết game nào mới ra gần đây không?” Mây lấy tối đa ba tựa từ cửa hàng đã chọn, kèm liên kết cửa hàng. Danh sách này không xếp hạng theo gu cá nhân và không bao quát mọi nền tảng.
- “Anh thích tự tập đàn piano.” Nếu đủ tò mò, Mây có thể gợi ý **Tra thêm về piano**. Bấm gợi ý để điền vào ô chat, rồi gửi khi bạn muốn.

Mây chỉ hỗ trợ ba nguồn trên, chưa duyệt web tùy ý, chưa theo dõi tin tức hoặc tìm kiếm khi bạn vắng mặt. Khi Mây không nhận ra ý định, thử câu ngắn “Tra cứu …” hoặc dùng nút **Tra cứu** cạnh tiêu đề. Công cụ tra riêng chỉ hiển thị trích đoạn, đóng hộp thoại sẽ xóa kết quả khỏi giao diện.

## Chọn nguồn game mới

Trong bảng bên, tìm **Nguồn game mới**. Tùy chọn này áp dụng trong tab hiện tại, đến khi tải lại trang.

| Lựa chọn | Cách xử lý |
|---|---|
| Steam, dự phòng GOG | Mặc định. Với câu hỏi chung, tra Steam trước. Nếu kết nối lỗi hoặc không có game phù hợp, thử GOG. Khi bạn nêu rõ Steam hoặc GOG, Mây chỉ tra cửa hàng đó. |
| Chỉ GOG | Bỏ qua Steam và thời gian chờ kết nối. |
| Chỉ Steam | Chỉ gọi Steam, kể cả khi không có kết quả. |

Steam cung cấp mục **New Releases** cho khu vực Việt Nam. Với GOG, Mây lấy tối đa 12 mục gần nhất trong khoảng từ 90 ngày trước đến hôm nay theo UTC. Mây lọc theo loại, trạng thái, tên và ngày phát hành để bỏ qua game chưa ra, bản chơi thử và nội dung bổ sung. Ngày ghi theo cửa hàng có thể khác ngày game ra mắt trên nền tảng khác.

### Kiểm tra kết nối

Trong PowerShell ở thư mục dự án, chạy `npm.cmd run doctor -- --web`. Lệnh chủ động thử Wikipedia với từ khóa cố định **piano**, Steam và GOG kể cả khi đã tắt tra trong chat. Không cần chạy Ollama. Lệnh không đọc lịch sử, không gọi Jev và không thay đổi cài đặt. Khi một nguồn lỗi, lệnh vẫn kiểm tra các nguồn còn lại rồi trả mã thoát 1.

Lỗi DNS liên quan đến phân giải tên miền. Lỗi TLS liên quan đến kết nối bảo mật hoặc chứng chỉ. HTTP 403 cho biết yêu cầu bị từ chối. Hết thời gian chờ có thể do đường truyền hoặc dịch vụ. Chỉ một lần lỗi chưa đủ để kết luận có chặn IP theo vùng. Nếu GOG hoạt động, có thể chọn **Chỉ GOG**.

## Đọc nguồn và lưu trên máy

Mở phần nguồn dưới câu trả lời để xem trích đoạn, thời điểm truy cập và liên kết. Với Wikipedia, model chat trên máy tóm tắt tối đa ba trích đoạn. Mây ưu tiên bài trùng chủ đề rồi kiểm tra trích dẫn, chữ số và từ khóa từng câu. Khi không kiểm tra được bản tóm tắt, Mây có thể hiện trích nguyên văn hoặc báo thiếu căn cứ. Nút tra riêng vẫn cho xem kết quả gốc. Hãy đối chiếu bản gốc. Dấu [1] chỉ vị trí nguồn và không bảo đảm mọi diễn giải đều đúng.

Bấm **Lưu trích đoạn** để thêm một bài Wikipedia vào **Thư viện nguồn**, tối đa 32 bài. Thư viện khớp theo tên bài, với kết quả đầu còn khớp theo từ khóa đã tra. Bài lưu có thể cũ. Nguồn Steam và GOG thay đổi liên tục nên chỉ giữ trong lịch sử. Muốn cập nhật bài đã lưu, bỏ bản cũ khỏi thư viện rồi tra và lưu lại. Xóa lịch sử vẫn giữ thư viện. Bỏ một nguồn khỏi thư viện vẫn giữ trích đoạn trong lịch sử cũ.

## Quyền riêng tư

Wikipedia nhận từ khóa và có thể thấy IP. Steam nhận yêu cầu tới một danh sách cố định, không kèm từ khóa. GOG nhận khoảng ngày và thiết lập cửa hàng. Các dịch vụ có thể thấy IP. Ứng dụng không gửi lịch sử hay ghi chú đính kèm cho ba nguồn này. Tránh gõ thông tin riêng vào truy vấn. Nếu bật [Jev](setup.md#jev), tin nhắn hiện tại vẫn có thể được gửi đến TypeSafe theo cấu hình đánh giá cảm xúc.

Lượt tra trong chat, gồm câu hỏi, lời đáp, từ khóa và trích đoạn, nằm trong SQLite và các bản sao lưu chưa mã hóa. Mây tách dữ liệu này khỏi sổ trải nghiệm và [tập mẫu cần duyệt](learning.md). Mỗi yêu cầu dùng một địa chỉ HTTPS cố định, từ chối chuyển hướng và giới hạn 9 giây. Kích thước tối đa là 128 KiB với Wikipedia và Steam, 256 KiB với GOG. Nếu phải thử cả hai cửa hàng, tổng thời gian chờ mạng có thể tới 18 giây. Khi mất kết nối, Mây báo chưa xác minh được.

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
