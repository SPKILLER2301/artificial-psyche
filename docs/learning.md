# Chọn dữ liệu cho Mây

Mây sử dụng [bộ lọc](../learning-policy.json). Khi trò chuyện, Mây kiểm tra trước khi đề xuất hoặc tự lưu ký ức mới. Khi chuẩn bị dữ liệu ngoài, lệnh `curate` tạo danh sách các dòng cần đọc lại. Quá trình kiểm duyệt không tự huấn luyện hay tự đưa mẫu vào lời nhắn.
Chọn [Dataset Studio](studio.md) để soạn mẫu nhiều lượt độc lập với lịch sử chat.

<a id="dataset"></a>
## Tạo mẫu từ câu trả lời của Mây

1. Mở **Đánh giá câu này → Viết lại câu trả lời**. Tin và câu gốc được chép vào hai ô để chỉnh sửa. Điền câu mong muốn, loại tên riêng, địa chỉ, bí mật và chi tiết nhận dạng khỏi cả ba ô. Mỗi ô tối đa 1.500 ký tự. Mỗi mẫu chỉ có một lượt nên viết đủ ngữ cảnh để đọc riêng.
2. Chọn **Lưu nháp** nếu muốn xem lại sau. Mở **Ký ức → Duyệt mẫu hội thoại** để sửa hoặc xóa, kể cả khi tin đã ra khỏi 50 lượt gần nhất. Lưu nháp một mẫu đã duyệt sẽ hủy trạng thái duyệt.
3. Chọn **Duyệt để xuất** sau khi kiểm tra quyền sử dụng và thông tin riêng. Bộ lọc chỉ phát hiện một số dấu hiệu. Bộ lọc mẫu chat dùng cùng chính sách với ký ức suy ra, loại cả nội dung người lớn và hài đen. Nguồn ngoài có quy trình riêng bên dưới.
4. Bảng tổng hợp đếm nháp, mẫu đã duyệt và số mẫu có thể xuất. Nếu trùng tin sau khi chuẩn hóa hoa thường và khoảng trắng, lượt chat mới nhất đủ điều kiện được ưu tiên. **Tải SFT** tạo tệp JSONL có trường `messages` gồm tin và câu mong muốn. **Tải DPO** tạo `prompt`, `chosen`, `rejected` dạng danh sách tin nhắn. Mỗi dòng là một mẫu. Kiểm tra định dạng với công cụ huấn luyện của bạn.
5. Xóa mẫu giữ nguyên tin gốc. Xóa trò chuyện xóa cả mẫu liên quan. Bản sao lưu SQLite và tệp đã tải vẫn có thể chứa dữ liệu. Cất riêng các tệp này, không đưa lên Git.

Viết lại chỉ sửa bản sao. Model không tự học từ nhãn, không nhận mẫu này trong prompt và không tự gửi dữ liệu để huấn luyện.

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

## Ước tính chi phí thử QLoRA cho model 4B

Bản hiện tại hỗ trợ [đánh giá từng câu trên máy](guide.md#continuity) và kiểm duyệt nguồn dữ liệu rời. Dự án chưa có quy trình huấn luyện tự động. Chỉ nên thuê máy khi đã có bộ mẫu sạch, có quyền sử dụng, tập đánh giá riêng và mã huấn luyện chạy thử được.

1. Thử Colab miễn phí nếu có GPU. Tài nguyên và thời lượng phiên có thể thay đổi. Lưu checkpoint thường xuyên và thử khôi phục trước khi chạy dài.
2. Với GPU 16 GB, bắt đầu bằng QLoRA 4 bit, microbatch 1, chuỗi 1.024 token và gradient checkpointing. Thử 2.048 token sau khi đo đỉnh VRAM. Dung lượng thực tế còn tùy model, kiến trúc và thư viện. Với RTX 50, kiểm tra PyTorch và các kernel hỗ trợ Blackwell (sm_120).
3. Dùng đúng checkpoint gốc tương ứng, tokenizer và mẫu hội thoại của model dự kiến triển khai. Kiểm tra giấy phép. Tên tệp GGUF đang chạy trong Ollama chưa đủ để xác định checkpoint huấn luyện. Xác minh cách hợp nhất adapter và xuất lại GGUF trước khi thuê máy lâu.
4. Đo 50–100 bước sau khởi động với cùng dữ liệu, độ dài và batch hiệu dụng. So sánh số token mỗi giây, đỉnh VRAM và kết quả trên tập đánh giá. Cộng thời gian tải model, cài môi trường, lưu, xuất và tải kết quả. Tính cả cách làm tròn phiên, phí lưu trữ và truyền dữ liệu nếu có.
5. Ví dụ, máy 7.000 điểm/giờ chạy 5 giờ hết 35.000 điểm. Để rẻ hơn, máy 12.000 điểm/giờ phải xong trong dưới 2 giờ 55 phút nếu tính theo thời gian thực và bỏ qua phí khác. Kiểm tra tỷ lệ đổi điểm trước khi nạp. Đây là phép tính minh họa, thời gian thực tế cần đo.
6. Trước khi trả máy, sao chép adapter, cấu hình, nhật ký đã lọc và checkpoint cần giữ sang nơi riêng tư, kiểm tra đọc lại được rồi tắt gia hạn và giải phóng tài nguyên. Kiểm tra cả ổ đĩa còn tính phí.

Chỉ đưa các mẫu đã duyệt và ẩn danh lên môi trường bên ngoài. Giữ file `.env`, SQLite, bản sao lưu và lịch sử trò chuyện gốc trên máy. Khi kiểm tra chất lượng, so sánh trước và sau với cùng bộ câu hỏi, có cả tình huống ngoài tập huấn luyện. Giữ lại model cũ để quay về nếu bản mới bịa ký ức nhiều hơn.

## Cấu trúc, dung lượng và nguồn tham khảo

Một bản ghi trong bảng `samples` của `data/psyche.sqlite` có `turn_id` liên kết lượt gốc, `revision` để tránh ghi đè từ tab khác, `approved` (0 hoặc 1) và ba trường văn bản. Ví dụ:

```json
{
  "prompt": "Chán quá.",
  "chosen": "Cứ từ từ thôi, em vẫn ở đây mà.",
  "rejected": "Em hiểu anh đang buồn."
}
```

Ba trường trên là dữ liệu biên tập một lượt. Các mã nội bộ, nhãn và lịch sử còn lại không đi vào tệp JSONL. Bản SFT chỉ có tin và câu mong muốn. DPO giữ thêm phương án bị loại. Ví dụ này minh họa cấu trúc. Nếu thiếu ngữ cảnh, nên viết lại tin để người đọc biết người nói đang buồn hay rảnh rỗi.

Đo trên SQLite trong RAM, trang 4.096 byte, 3.000 lượt giả lập có sẵn, mỗi mẫu như trên với số thứ tự trong ngoặc ở cuối tin để tránh lọc trùng. Khi thêm 3.000 mẫu đã duyệt, cơ sở dữ liệu tăng 425.984 byte. Tệp SFT UTF-8 dùng 421.893 byte, DPO dùng 670.893 byte, một ký tự LF sau mỗi dòng. Dung lượng tăng phụ thuộc độ dài, trang trống và cách lưu. Lịch sử, vector, bản sao lưu và tệp model cần thêm dung lượng riêng.

### Dữ liệu miễn phí để xem xét

| Nguồn | Giấy phép ghi trên thẻ dữ liệu | Cách dùng dự kiến |
|---|---|---|
| [OASST1](https://huggingface.co/datasets/OpenAssistant/oasst1) | Apache 2.0 | Có 952 tin được gắn nhãn tiếng Việt. Ghép theo parent_id và lọc vai, ngôn ngữ, chất lượng. Số tin khác số cặp hoàn chỉnh. |
| [EmpatheticDialogues](https://huggingface.co/datasets/facebook/empathetic_dialogues) | CC BY-NC 4.0 | Hội thoại đồng cảm tiếng Anh. Ghi nguồn, ghi rõ sửa đổi và chỉ dùng phi thương mại theo giấy phép. |
| [UltraFeedback Binarized](https://huggingface.co/datasets/HuggingFaceH4/ultrafeedback_binarized) | MIT trên thẻ dữ liệu | Tham khảo các cặp ưu tiên tiếng Anh cho DPO. Kiểm tra thêm quyền của từng nguồn gốc trước khi dùng. |

Các bộ trên chưa được nhập vào Mây. Giữ riêng nguồn, phiên bản, giấy phép và thông tin ghi công. Loại nội dung riêng tư, không rõ quyền, sai vai hoặc trái chính sách dự án. Tách dữ liệu đánh giá theo cả cuộc hội thoại trước khi tạo cặp để tránh trùng với tập huấn luyện.
